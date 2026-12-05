import { addDays, addMinutes, formatISO, startOfDay, setHours, setMinutes } from 'date-fns'

export interface SchedulePlateInput {
  id: string
  hours: number
  name?: string
}

export interface ScheduleOptions {
  workHoursPerDay: number
  continuousPrinting: boolean
  plateChangeoverMin: number
  earliestStart?: Date
  workDayStartHour?: number
  packingBufferDays?: number
}

export interface ScheduledPlate {
  plateId: string
  name?: string
  day: string
  start: string
  end: string
  hours: number
}

export interface ScheduleResult {
  plates: ScheduledPlate[]
  completionDate: string
  suggestedDelivery: string
}

function dayStart(d: Date, hour: number): Date {
  return setMinutes(setHours(startOfDay(d), hour), 0)
}

export function schedulePlates(
  plates: SchedulePlateInput[],
  options: ScheduleOptions,
): ScheduleResult {
  const workHour = options.workDayStartHour ?? 9
  const packingBufferDays = options.packingBufferDays ?? 1
  let cursor = options.earliestStart ? new Date(options.earliestStart) : new Date()
  if (!options.continuousPrinting) {
    const start = dayStart(cursor, workHour)
    if (cursor < start) cursor = start
  }

  const result: ScheduledPlate[] = []
  const workMs = options.workHoursPerDay * 60 * 60 * 1000

  for (const plate of plates) {
    const durationMin = plate.hours * 60 + options.plateChangeoverMin
    const durationMs = durationMin * 60 * 1000
    const forceContinuous =
      options.continuousPrinting || plate.hours > options.workHoursPerDay

    if (forceContinuous) {
      const start = new Date(cursor)
      const end = addMinutes(start, durationMin)
      result.push({
        plateId: plate.id,
        name: plate.name,
        day: formatISO(startOfDay(start), { representation: 'date' }),
        start: start.toISOString(),
        end: end.toISOString(),
        hours: plate.hours,
      })
      cursor = end
      continue
    }

    // Pack into work windows without splitting plates
    for (;;) {
      const windowStart = dayStart(cursor, workHour)
      const windowEnd = new Date(windowStart.getTime() + workMs)
      if (cursor < windowStart) cursor = windowStart
      if (cursor.getTime() + durationMs <= windowEnd.getTime()) {
        const start = new Date(cursor)
        const end = addMinutes(start, durationMin)
        result.push({
          plateId: plate.id,
          name: plate.name,
          day: formatISO(startOfDay(start), { representation: 'date' }),
          start: start.toISOString(),
          end: end.toISOString(),
          hours: plate.hours,
        })
        cursor = end
        break
      }
      // Next day
      cursor = dayStart(addDays(windowStart, 1), workHour)
    }
  }

  const last = result[result.length - 1]
  const completionDate = last
    ? formatISO(startOfDay(new Date(last.end)), { representation: 'date' })
    : formatISO(startOfDay(new Date()), { representation: 'date' })
  const suggestedDelivery = formatISO(
    addDays(new Date(completionDate), packingBufferDays),
    { representation: 'date' },
  )

  return { plates: result, completionDate, suggestedDelivery }
}
