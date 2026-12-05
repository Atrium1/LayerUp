import type { CostSettings, PlateGramLine, QuoteBreakdown, TemplatePlate } from '../types'

export interface CostInput {
  plates: Pick<TemplatePlate, 'hours' | 'grams'>[]
  amsWastePct: number
  packagingCost: number
  laborMinutes: number
  marginPct: number
  rushApplied?: boolean
  settings: Pick<
    CostSettings,
    | 'electricityPrice'
    | 'a1Kw'
    | 'hourlyOverhead'
    | 'fixedMarkup'
    | 'rushPct'
    | 'minPriceFloor'
    | 'minPriceMode'
    | 'plateChangeoverMin'
    | 'laborHourlyRate'
    | 'failureBufferPct'
  >
  /** Fallback ₺/kg when a gram line has no costPerKg */
  defaultCostPerKg?: number
}

export function sumPlateGrams(grams: PlateGramLine[]): number {
  return grams.reduce((s, g) => s + (g.grams || 0), 0)
}

export function filamentCostFromGrams(
  grams: PlateGramLine[],
  billMultiplier: number,
  defaultCostPerKg = 350,
): number {
  return grams.reduce((sum, line) => {
    const billed = line.grams * billMultiplier
    const perKg = line.costPerKg ?? defaultCostPerKg
    return sum + (billed / 1000) * perKg
  }, 0)
}

export function calculateQuote(input: CostInput): QuoteBreakdown {
  const {
    plates,
    amsWastePct,
    packagingCost,
    laborMinutes,
    marginPct,
    rushApplied = false,
    settings,
    defaultCostPerKg = 350,
  } = input

  const allGrams = plates.flatMap((p) => p.grams)
  const filamentNetG = sumPlateGrams(allGrams)
  const billMultiplier = (1 + amsWastePct) * (1 + settings.failureBufferPct)
  const filamentBillG = filamentNetG * billMultiplier
  const filamentCost = filamentCostFromGrams(allGrams, billMultiplier, defaultCostPerKg)

  const plateCount = Math.max(plates.length, 1)
  const plateHours = plates.reduce((s, p) => s + (p.hours || 0), 0)
  const changeoverH =
    Math.max(plateCount - 1, 0) * (settings.plateChangeoverMin / 60)
  const printHours = plateHours + changeoverH

  const electricityCost = printHours * settings.a1Kw * settings.electricityPrice
  const overheadCost = printHours * settings.hourlyOverhead
  const laborCost = (laborMinutes / 60) * settings.laborHourlyRate

  const baseCost =
    filamentCost + electricityCost + overheadCost + laborCost + packagingCost
  const priceMargined = baseCost * (1 + marginPct) + settings.fixedMarkup
  const rushPct = rushApplied ? settings.rushPct : 0
  const priceRushed = priceMargined * (1 + rushPct)
  const belowFloor = priceRushed < settings.minPriceFloor
  const finalQuote =
    settings.minPriceMode === 'block'
      ? Math.max(priceRushed, settings.minPriceFloor)
      : priceRushed

  const lines: QuoteBreakdown['lines'] = [
    { label: 'costLineFilament', amount: round2(filamentCost) },
    { label: 'costLineElectricity', amount: round2(electricityCost) },
    { label: 'costLineOverhead', amount: round2(overheadCost) },
    { label: 'costLineLabor', amount: round2(laborCost) },
    { label: 'costLinePackaging', amount: round2(packagingCost) },
  ]

  return {
    filamentNetG: round2(filamentNetG),
    filamentBillG: round2(filamentBillG),
    filamentCost: round2(filamentCost),
    printHours: round2(printHours),
    electricityCost: round2(electricityCost),
    overheadCost: round2(overheadCost),
    laborCost: round2(laborCost),
    packagingCost: round2(packagingCost),
    baseCost: round2(baseCost),
    marginPct,
    fixedMarkup: settings.fixedMarkup,
    priceMargined: round2(priceMargined),
    rushApplied,
    rushPct,
    priceRushed: round2(priceRushed),
    minPriceFloor: settings.minPriceFloor,
    belowFloor,
    finalQuote: round2(finalQuote),
    lines,
  }
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export function formatTry(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 2,
  }).format(amount)
}
