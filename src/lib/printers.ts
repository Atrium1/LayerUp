import type { Printer } from '../types'
import { db } from './db/dexie'
import { id, nowIso } from './id'

/** Historical hard-coded machine id — also primary printer id after migration. */
export const DEFAULT_PRINTER_ID = 'a1'

export async function ensurePrimaryPrinter(workshopId: string): Promise<Printer> {
  const existing = await db.printers
    .where('workshopId')
    .equals(workshopId)
    .filter((p) => !p.archivedAt)
    .toArray()

  if (existing.length > 0) {
    const primary = existing.find((p) => p.isPrimary) ?? existing[0]
    if (!primary.isPrimary) {
      await db.printers.update(primary.id, { isPrimary: true, updatedAt: nowIso() })
    }
    return primary
  }

  const byId = await db.printers.get(DEFAULT_PRINTER_ID)
  if (byId && byId.workshopId === workshopId && !byId.archivedAt) {
    if (!byId.isPrimary) {
      await db.printers.update(byId.id, { isPrimary: true, updatedAt: nowIso() })
    }
    return { ...byId, isPrimary: true }
  }

  const ts = nowIso()
  const printer: Printer = {
    id: DEFAULT_PRINTER_ID,
    workshopId,
    name: 'A1 Combo',
    model: 'Bambu Lab A1 Combo',
    isPrimary: true,
    bambu: null,
    archivedAt: null,
    updatedAt: ts,
  }
  await db.printers.put(printer)

  // Migrate legacy jobs still on 'a1'
  await db.jobs
    .where('workshopId')
    .equals(workshopId)
    .modify((job) => {
      if (!job.machineId) job.machineId = DEFAULT_PRINTER_ID
    })

  const machine = await db.machine.where('workshopId').equals(workshopId).first()
  if (machine && !machine.printerId) {
    await db.machine.update(machine.id, {
      printerId: DEFAULT_PRINTER_ID,
      updatedAt: ts,
    })
  }

  return printer
}

export async function listPrinters(workshopId: string) {
  await ensurePrimaryPrinter(workshopId)
  return db.printers
    .where('workshopId')
    .equals(workshopId)
    .filter((p) => !p.archivedAt)
    .toArray()
}

export async function addPrinter(opts: {
  workshopId: string
  name: string
  model?: string
}) {
  await ensurePrimaryPrinter(opts.workshopId)
  const row: Printer = {
    id: id(),
    workshopId: opts.workshopId,
    name: opts.name.trim() || 'Printer',
    model: opts.model,
    isPrimary: false,
    bambu: null,
    archivedAt: null,
    updatedAt: nowIso(),
  }
  await db.printers.add(row)
  return row
}

export async function setPrimaryPrinter(workshopId: string, printerId: string) {
  const all = await db.printers.where('workshopId').equals(workshopId).toArray()
  const ts = nowIso()
  await db.transaction('rw', db.printers, async () => {
    for (const p of all) {
      await db.printers.update(p.id, {
        isPrimary: p.id === printerId,
        updatedAt: ts,
      })
    }
  })
}

/** Max scheduledEnd of queued/printing jobs on this printer (for enqueue). */
export async function printerQueueEarliestStart(
  workshopId: string,
  printerId: string,
): Promise<Date> {
  const jobs = await db.jobs
    .where('workshopId')
    .equals(workshopId)
    .filter(
      (j) =>
        j.machineId === printerId &&
        (j.status === 'queued' || j.status === 'printing'),
    )
    .toArray()
  if (jobs.length === 0) return new Date()

  const jobIds = new Set(jobs.map((j) => j.id))
  const plates = await db.jobPlates.toArray()
  let maxEnd = 0
  for (const p of plates) {
    if (!jobIds.has(p.jobId) || !p.scheduledEnd) continue
    const t = Date.parse(p.scheduledEnd)
    if (t > maxEnd) maxEnd = t
  }
  if (!maxEnd) return new Date()
  const d = new Date(maxEnd)
  return d.getTime() > Date.now() ? d : new Date()
}
