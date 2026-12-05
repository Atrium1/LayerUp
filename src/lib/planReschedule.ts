import { setHours, setMinutes, startOfDay } from 'date-fns'
import { db } from './db/dexie'
import { schedulePlates } from './schedule'
import { getCostSettings } from './workshop'
import { nowIso } from './id'
import {
  cancelPlateNotifications,
  scheduleJobPlateNotifications,
} from './notifications'
import { enqueueCalendarSync } from './calendarOutbox'

export type RescheduleMode = 'after_queue' | 'today_morning'

function intervalsOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  const as = Date.parse(aStart)
  const ae = Date.parse(aEnd)
  const bs = Date.parse(bStart)
  const be = Date.parse(bEnd)
  if (![as, ae, bs, be].every(Number.isFinite)) return false
  return as < be && bs < ae
}

/** True if proposed plate windows overlap other queued/printing jobs on same printer. */
export async function hasScheduleConflict(
  workshopId: string,
  printerId: string,
  excludeJobId: string,
  proposed: { start: string; end: string }[],
): Promise<boolean> {
  const jobs = await db.jobs
    .where('workshopId')
    .equals(workshopId)
    .filter(
      (j) =>
        j.id !== excludeJobId &&
        j.machineId === printerId &&
        (j.status === 'queued' || j.status === 'printing'),
    )
    .toArray()
  const jobIds = new Set(jobs.map((j) => j.id))
  const others = (await db.jobPlates.toArray()).filter(
    (p) => jobIds.has(p.jobId) && p.scheduledStart && p.scheduledEnd,
  )
  for (const prop of proposed) {
    for (const o of others) {
      if (
        intervalsOverlap(
          prop.start,
          prop.end,
          o.scheduledStart!,
          o.scheduledEnd!,
        )
      ) {
        return true
      }
    }
  }
  return false
}

export async function rescheduleJob(
  jobId: string,
  mode: RescheduleMode,
  opts?: { force?: boolean },
): Promise<{ conflict: boolean; applied: boolean }> {
  const job = await db.jobs.get(jobId)
  if (!job) throw new Error('Job not found')
  const plates = (await db.jobPlates.where('jobId').equals(jobId).toArray()).sort(
    (a, b) => a.index - b.index,
  )
  const settings = await getCostSettings(job.workshopId)
  const workDayStartHour = 9

  let earliestStart: Date
  if (mode === 'after_queue') {
    const jobs = await db.jobs
      .where('workshopId')
      .equals(job.workshopId)
      .filter(
        (j) =>
          j.id !== jobId &&
          j.machineId === job.machineId &&
          (j.status === 'queued' || j.status === 'printing'),
      )
      .toArray()
    const ids = new Set(jobs.map((j) => j.id))
    const allPlates = await db.jobPlates.toArray()
    let maxEnd = 0
    for (const p of allPlates) {
      if (!ids.has(p.jobId) || !p.scheduledEnd) continue
      maxEnd = Math.max(maxEnd, Date.parse(p.scheduledEnd))
    }
    earliestStart = maxEnd > Date.now() ? new Date(maxEnd) : new Date()
  } else {
    const today = startOfDay(new Date())
    earliestStart = setMinutes(setHours(today, workDayStartHour), 0)
    if (earliestStart.getTime() < Date.now() && !settings.continuousPrinting) {
      earliestStart = new Date()
    } else if (earliestStart.getTime() < Date.now() && settings.continuousPrinting) {
      earliestStart = new Date()
    }
  }

  const schedule = schedulePlates(
    plates.map((p) => ({ id: p.id, hours: p.hours, name: p.name })),
    {
      workHoursPerDay: settings.workHoursPerDay,
      continuousPrinting: settings.continuousPrinting,
      plateChangeoverMin: settings.plateChangeoverMin,
      packingBufferDays: settings.packingBufferDays,
      earliestStart,
      workDayStartHour,
    },
  )

  const proposed = schedule.plates.map((s) => ({ start: s.start, end: s.end }))
  const conflict = await hasScheduleConflict(
    job.workshopId,
    job.machineId,
    jobId,
    proposed,
  )

  if (conflict && !opts?.force) {
    return { conflict: true, applied: false }
  }

  const ts = nowIso()
  for (const s of schedule.plates) {
    await db.jobPlates.update(s.plateId, {
      scheduledDay: s.day,
      scheduledStart: s.start,
      scheduledEnd: s.end,
    })
  }
  await db.jobs.update(jobId, {
    scheduledStart: schedule.plates[0]?.start ?? null,
    scheduledEnd: schedule.plates[schedule.plates.length - 1]?.end ?? null,
    updatedAt: ts,
  })

  await cancelPlateNotifications(jobId)
  await scheduleJobPlateNotifications(jobId, job.title, {
    title: 'Plate ending soon',
    bodyFor: (name) => `${name} — about to finish`,
  })
  await enqueueCalendarSync(job.workshopId, jobId, 'update', {
    title: job.title,
    start: schedule.plates[0]?.start,
    end: schedule.plates[schedule.plates.length - 1]?.end,
    calendarEventId: job.calendarEventId,
  })

  return { conflict, applied: true }
}
