import type {
  ChecklistItem,
  CostSettings,
  Job,
  JobPlate,
  JobStatus,
  ProductTemplate,
  QuoteBreakdown,
} from '../types'
import { calculateQuote, sumPlateGrams } from './costing'
import { db } from './db/dexie'
import { DEFAULT_CHECKLIST } from './defaults'
import { id, nowIso } from './id'
import { schedulePlates } from './schedule'
import { releaseJobReserves, reserveGramsForJob } from './stock'
import { enrichPlatesFromStock } from './stockPricing'
import { getCostSettings, getMachine } from './workshop'
import { enqueueCalendarSync } from './calendarOutbox'
import {
  cancelPlateNotifications,
  pushReminder,
  scheduleJobPlateNotifications,
} from './notifications'
import {
  DEFAULT_PRINTER_ID,
  ensurePrimaryPrinter,
  printerQueueEarliestStart,
} from './printers'
import { consumeDefaultPackagingOnDeliver } from './consumables'

function cloneChecklist(items: ChecklistItem[]): ChecklistItem[] {
  return items.map((c) => ({ ...c, done: false, id: c.id || id() }))
}

export async function createJobFromTemplate(opts: {
  workshopId: string
  template: ProductTemplate
  customerId?: string | null
  customerName?: string
  rushApplied?: boolean
  delivery?: Job['delivery']
  address?: string
  payment?: Job['payment']
  notes?: string
  customerOrderId?: string | null
  printerId?: string
}): Promise<{ job: Job; plates: JobPlate[]; quote: QuoteBreakdown }> {
  const settings = await getCostSettings(opts.workshopId)
  await ensurePrimaryPrinter(opts.workshopId)
  const printerId = opts.printerId ?? (await ensurePrimaryPrinter(opts.workshopId)).id
  const rushApplied = !!opts.rushApplied
  const margin = opts.template.marginOverride ?? settings.defaultMarginPct
  const spools = await db.spools
    .where('workshopId')
    .equals(opts.workshopId)
    .filter((s) => !s.archivedAt)
    .toArray()
  const pricedPlates = enrichPlatesFromStock(opts.template.plates, spools)

  const quote = calculateQuote({
    plates: pricedPlates,
    amsWastePct: opts.template.amsWastePct,
    packagingCost: opts.template.packagingCost,
    laborMinutes: opts.template.laborMinutes,
    marginPct: margin,
    rushApplied,
    settings,
  })

  if (quote.belowFloor && settings.minPriceMode === 'block') {
    throw new Error(`Minimum fiyatın altında (${settings.minPriceFloor} ₺).`)
  }

  const jobId = id()
  const ts = nowIso()
  const plateInputs = pricedPlates.map((p, index) => ({
    id: id(),
    index,
    name: p.name || `Plate ${index + 1}`,
    hours: p.hours,
    grams: p.grams,
  }))

  const earliestStart = await printerQueueEarliestStart(opts.workshopId, printerId)

  const schedule = schedulePlates(
    plateInputs.map((p) => ({ id: p.id, hours: p.hours, name: p.name })),
    {
      workHoursPerDay: settings.workHoursPerDay,
      continuousPrinting: settings.continuousPrinting,
      plateChangeoverMin: settings.plateChangeoverMin,
      packingBufferDays: settings.packingBufferDays,
      earliestStart,
    },
  )

  const checklistBase =
    opts.template.checklistDefault?.length > 0
      ? opts.template.checklistDefault
      : DEFAULT_CHECKLIST

  const plates: JobPlate[] = plateInputs.map((p) => {
    const sched = schedule.plates.find((s) => s.plateId === p.id)
    return {
      id: p.id,
      jobId,
      index: p.index,
      name: p.name,
      hours: p.hours,
      grams: p.grams,
      gramsEstimated: sumPlateGrams(p.grams),
      status: 'queued' as JobStatus,
      checklist: cloneChecklist(checklistBase),
      scheduledDay: sched?.day ?? null,
      scheduledStart: sched?.start ?? null,
      scheduledEnd: sched?.end ?? null,
    }
  })

  const job: Job = {
    id: jobId,
    workshopId: opts.workshopId,
    customerId: opts.customerId ?? null,
    templateId: opts.template.id,
    title: opts.customerName
      ? `${opts.template.name} — ${opts.customerName}`
      : opts.template.name,
    status: 'queued',
    payment: opts.payment ?? 'unpaid',
    delivery: opts.delivery ?? 'pickup',
    address: opts.address,
    notes: opts.notes,
    quoteSnapshot: quote,
    rushApplied,
    finalPrice: quote.finalQuote,
    scheduledStart: schedule.plates[0]?.start ?? null,
    scheduledEnd: schedule.plates[schedule.plates.length - 1]?.end ?? null,
    calendarEventId: null,
    machineId: printerId || DEFAULT_PRINTER_ID,
    customerOrderId: opts.customerOrderId ?? null,
    createdAt: ts,
    updatedAt: ts,
  }

  await db.transaction('rw', db.jobs, db.jobPlates, async () => {
    await db.jobs.add(job)
    await db.jobPlates.bulkAdd(plates)
  })

  await enqueueCalendarSync(opts.workshopId, job.id, 'create', {
    title: job.title,
    start: job.scheduledStart,
    end: job.scheduledEnd,
  })

  await scheduleJobPlateNotifications(job.id, job.title, {
    title: 'Plate ending soon',
    bodyFor: (name) => `${name} — about to finish`,
  })

  return { job, plates, quote }
}

export async function startJob(jobId: string) {
  const job = await db.jobs.get(jobId)
  if (!job) throw new Error('İş bulunamadı')
  if (job.status === 'printing') return job

  const plates = await db.jobPlates.where('jobId').equals(jobId).toArray()
  const template = job.templateId ? await db.templates.get(job.templateId) : null
  const settings = await getCostSettings(job.workshopId)
  const ams = template?.amsWastePct ?? settings.defaultAmsWastePct

  const reserve = await reserveGramsForJob(
    job.workshopId,
    jobId,
    plates.flatMap((p) => p.grams),
    ams,
    settings.failureBufferPct,
  )
  if (!reserve.ok) {
    throw new Error(`Yetersiz stok: ${reserve.missing.join(', ')}`)
  }

  const machine = await getMachine(job.workshopId, job.machineId)
  const ts = nowIso()
  await db.jobs.update(jobId, { status: 'printing', updatedAt: ts })
  await db.machine.put({
    ...machine,
    printerId: job.machineId,
    status: 'printing',
    activeJobId: jobId,
    updatedAt: ts,
  })

  const firstEnd = plates.sort((a, b) => a.index - b.index)[0]?.scheduledEnd
  if (firstEnd) {
    await pushReminder({
      workshopId: job.workshopId,
      kind: 'plate_end',
      title: 'Plate bitiş',
      body: `${job.title} — ilk plate tahmini bitiş`,
      dueAt: firstEnd,
      refId: jobId,
    })
  }

  await scheduleJobPlateNotifications(job.id, job.title, {
    title: 'Plate ending soon',
    bodyFor: (name) => `${name} — about to finish`,
  })

  await enqueueCalendarSync(job.workshopId, jobId, 'update', {
    title: `[Basılıyor] ${job.title}`,
    start: job.scheduledStart,
    end: job.scheduledEnd,
    calendarEventId: job.calendarEventId,
  })

  return (await db.jobs.get(jobId))!
}

export async function completeJob(jobId: string) {
  const job = await db.jobs.get(jobId)
  if (!job) throw new Error('İş bulunamadı')
  const plates = await db.jobPlates.where('jobId').equals(jobId).toArray()
  const hours = plates.reduce((s, p) => s + p.hours, 0)
  const machine = await getMachine(job.workshopId, job.machineId)
  const ts = nowIso()

  await db.jobs.update(jobId, { status: 'done', updatedAt: ts })
  await db.jobPlates.where('jobId').equals(jobId).modify({ status: 'done' })
  await db.machine.put({
    ...machine,
    printerId: job.machineId,
    status: 'idle',
    activeJobId: null,
    cumulativePrintHours: machine.cumulativePrintHours + hours,
    updatedAt: ts,
  })

  await cancelPlateNotifications(jobId)
  await maybeMaintenanceReminder(job.workshopId, job.machineId)
  await enqueueCalendarSync(job.workshopId, jobId, 'update', {
    title: `[Bitti] ${job.title}`,
    start: job.scheduledStart,
    end: job.scheduledEnd,
    calendarEventId: job.calendarEventId,
  })
  return (await db.jobs.get(jobId))!
}

export async function markJobDelivered(jobId: string) {
  const job = await db.jobs.get(jobId)
  if (!job) return
  await db.jobs.update(jobId, { status: 'delivered', updatedAt: nowIso() })
  await consumeDefaultPackagingOnDeliver(
    job.workshopId,
    job.quoteSnapshot.packagingCost ?? 0,
  )
}

export async function failJob(jobId: string, note?: string) {
  const job = await db.jobs.get(jobId)
  if (!job) throw new Error('İş bulunamadı')
  const plates = await db.jobPlates.where('jobId').equals(jobId).toArray()
  const hours = plates.reduce((s, p) => s + p.hours, 0)
  const grams = estimateFromPlates(plates)
  const machine = await getMachine(job.workshopId, job.machineId)
  const ts = nowIso()

  await db.failures.add({
    id: id(),
    workshopId: job.workshopId,
    jobId,
    wastedGrams: grams,
    wastedHours: hours,
    note,
    createdAt: ts,
  })

  await db.jobs.update(jobId, { status: 'failed', updatedAt: ts })
  await db.machine.put({
    ...machine,
    printerId: job.machineId,
    status: 'idle',
    activeJobId: null,
    cumulativePrintHours: machine.cumulativePrintHours + hours,
    updatedAt: ts,
  })

  await cancelPlateNotifications(jobId)
  await maybeMaintenanceReminder(job.workshopId, job.machineId)
  await enqueueCalendarSync(job.workshopId, jobId, 'update', {
    title: `[Başarısız] ${job.title}`,
    start: job.scheduledStart,
    end: job.scheduledEnd,
    calendarEventId: job.calendarEventId,
  })
}

function estimateFromPlates(plates: JobPlate[]) {
  return plates.reduce((s, p) => s + p.gramsEstimated, 0)
}

async function maybeMaintenanceReminder(workshopId: string, printerId?: string) {
  const machine = await getMachine(workshopId, printerId)
  const settings = await getCostSettings(workshopId)
  const since = machine.cumulativePrintHours - machine.lastMaintenanceHours
  if (since >= settings.maintenanceEveryHours) {
    await pushReminder({
      workshopId,
      kind: 'maintenance',
      title: 'Bakım zamanı',
      body: `${since.toFixed(0)} saat baskı — nozül/yatak kontrolü`,
      dueAt: nowIso(),
      refId: machine.id,
    })
  }
}

export async function cancelJob(jobId: string) {
  const job = await db.jobs.get(jobId)
  if (!job) return
  if (job.status === 'printing') {
    await releaseJobReserves(job.workshopId, jobId)
    const machine = await getMachine(job.workshopId, job.machineId)
    await db.machine.put({
      ...machine,
      status: 'idle',
      activeJobId: null,
      updatedAt: nowIso(),
    })
  }
  await cancelPlateNotifications(jobId)
  await enqueueCalendarSync(job.workshopId, jobId, 'delete', {
    calendarEventId: job.calendarEventId,
  })
  await db.jobs.delete(jobId)
  await db.jobPlates.where('jobId').equals(jobId).delete()
}

export async function reorderJob(jobId: string) {
  const job = await db.jobs.get(jobId)
  if (!job?.templateId) throw new Error('Şablon yok, tekrar sipariş edilemez')
  const template = await db.templates.get(job.templateId)
  if (!template) throw new Error('Şablon bulunamadı')
  let customerName: string | undefined
  if (job.customerId) {
    customerName = (await db.customers.get(job.customerId))?.name
  }
  return createJobFromTemplate({
    workshopId: job.workshopId,
    template,
    customerId: job.customerId,
    customerName,
    delivery: job.delivery,
    address: job.address,
    printerId: job.machineId,
  })
}

export function quoteFromBlank(
  settings: CostSettings,
  opts: {
    hours: number
    grams: number
    materialCostPerKg: number
    amsWastePct: number
    packagingCost: number
    laborMinutes: number
    marginPct: number
    rushApplied: boolean
  },
) {
  return calculateQuote({
    plates: [
      {
        hours: opts.hours,
        grams: [
          {
            material: 'PLA',
            color: 'Genel',
            grams: opts.grams,
            costPerKg: opts.materialCostPerKg,
          },
        ],
      },
    ],
    amsWastePct: opts.amsWastePct,
    packagingCost: opts.packagingCost,
    laborMinutes: opts.laborMinutes,
    marginPct: opts.marginPct,
    rushApplied: opts.rushApplied,
    settings,
  })
}
