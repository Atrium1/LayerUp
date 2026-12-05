import { describe, expect, it } from 'vitest'
import { schedulePlates } from './schedule'

describe('schedulePlates', () => {
  it('schedules continuous plates sequentially', () => {
    const start = new Date('2026-06-01T09:00:00.000Z')
    const result = schedulePlates(
      [
        { id: 'p1', hours: 5, name: 'Plate 1' },
        { id: 'p2', hours: 3, name: 'Plate 2' },
      ],
      {
        workHoursPerDay: 14,
        continuousPrinting: true,
        plateChangeoverMin: 30,
        earliestStart: start,
        packingBufferDays: 1,
      },
    )
    expect(result.plates).toHaveLength(2)
    expect(new Date(result.plates[0].start).getTime()).toBe(start.getTime())
    expect(new Date(result.plates[1].start).getTime()).toBeGreaterThan(
      new Date(result.plates[0].end).getTime() - 1,
    )
    expect(result.suggestedDelivery).toBeTruthy()
  })

  it('moves to next day when plate does not fit', () => {
    const start = new Date('2026-06-01T16:00:00')
    const result = schedulePlates(
      [{ id: 'p1', hours: 3, name: 'Afternoon' }],
      {
        workHoursPerDay: 8,
        continuousPrinting: false,
        plateChangeoverMin: 0,
        earliestStart: start,
        workDayStartHour: 9,
      },
    )
    // 9–17 window; 16:00 + 3h does not fit → next day
    expect(result.plates[0].day).not.toBe('2026-06-01')
  })
})
