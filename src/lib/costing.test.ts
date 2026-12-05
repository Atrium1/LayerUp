import { describe, expect, it } from 'vitest'
import { calculateQuote } from './costing'
import { defaultCostSettings } from './defaults'

describe('calculateQuote', () => {
  const settings = defaultCostSettings('w1')

  it('includes filament, electricity, overhead, labor, packaging', () => {
    const q = calculateQuote({
      plates: [
        {
          hours: 4,
          grams: [{ material: 'PLA', color: 'Siyah', grams: 80, costPerKg: 400 }],
        },
      ],
      amsWastePct: 0.1,
      packagingCost: 20,
      laborMinutes: 30,
      marginPct: 0.5,
      settings,
    })

    expect(q.filamentNetG).toBe(80)
    expect(q.filamentBillG).toBeGreaterThan(80)
    expect(q.filamentCost).toBeGreaterThan(0)
    expect(q.electricityCost).toBeGreaterThan(0)
    expect(q.baseCost).toBeGreaterThan(q.filamentCost)
    expect(q.finalQuote).toBeGreaterThan(q.baseCost)
    expect(q.belowFloor).toBeTypeOf('boolean')
  })

  it('applies rush multiplier', () => {
    const base = calculateQuote({
      plates: [{ hours: 2, grams: [{ material: 'PLA', color: 'Beyaz', grams: 50, costPerKg: 350 }] }],
      amsWastePct: 0,
      packagingCost: 0,
      laborMinutes: 0,
      marginPct: 0,
      rushApplied: false,
      settings: { ...settings, rushPct: 0.2, failureBufferPct: 0, fixedMarkup: 0 },
    })
    const rush = calculateQuote({
      plates: [{ hours: 2, grams: [{ material: 'PLA', color: 'Beyaz', grams: 50, costPerKg: 350 }] }],
      amsWastePct: 0,
      packagingCost: 0,
      laborMinutes: 0,
      marginPct: 0,
      rushApplied: true,
      settings: { ...settings, rushPct: 0.2, failureBufferPct: 0, fixedMarkup: 0 },
    })
    expect(rush.finalQuote).toBeCloseTo(base.finalQuote * 1.2, 1)
  })

  it('blocks below floor when mode is block', () => {
    const q = calculateQuote({
      plates: [{ hours: 0.1, grams: [{ material: 'PLA', color: 'X', grams: 1, costPerKg: 100 }] }],
      amsWastePct: 0,
      packagingCost: 0,
      laborMinutes: 0,
      marginPct: 0,
      settings: {
        ...settings,
        minPriceFloor: 500,
        minPriceMode: 'block',
        failureBufferPct: 0,
        fixedMarkup: 0,
      },
    })
    expect(q.finalQuote).toBe(500)
    expect(q.belowFloor).toBe(true)
  })
})
