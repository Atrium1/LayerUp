import { describe, expect, it } from 'vitest'
import { EMPTY_SNAPSHOT } from './types'
import { mapBambuReport, mapGcodeState } from './statusMap'

describe('mapGcodeState', () => {
  it('maps running states to printing', () => {
    expect(mapGcodeState('RUNNING')).toBe('printing')
    expect(mapGcodeState('PAUSE')).toBe('printing')
  })

  it('maps idle/finish to idle', () => {
    expect(mapGcodeState('IDLE')).toBe('idle')
    expect(mapGcodeState('FINISH')).toBe('idle')
  })
})

describe('mapBambuReport', () => {
  it('parses nested print object', () => {
    const snap = mapBambuReport(
      {
        print: {
          gcode_state: 'RUNNING',
          mc_percent: 42,
          mc_remaining_time: 55,
          subtask_name: 'bracket.gcode',
        },
      },
      EMPTY_SNAPSHOT,
    )
    expect(snap.connected).toBe(true)
    expect(snap.status).toBe('printing')
    expect(snap.progressPct).toBe(42)
    expect(snap.remainingMinutes).toBe(55)
    expect(snap.printName).toBe('bracket')
  })
})
