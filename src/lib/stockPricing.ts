import type { FilamentSpool, PlateGramLine, TemplatePlate } from '../types'

export function matchSpool(
  spools: FilamentSpool[],
  material: string,
  color: string,
): FilamentSpool | undefined {
  const m = material.trim().toLowerCase()
  const c = color.trim().toLowerCase()
  return spools.find(
    (s) =>
      !s.archivedAt &&
      s.material.toLowerCase() === m &&
      s.color.toLowerCase() === c,
  )
}

/** Attach spoolId + costPerKg from stock onto gram lines. */
export function enrichGramsFromStock(
  grams: PlateGramLine[],
  spools: FilamentSpool[],
): PlateGramLine[] {
  return grams.map((line) => {
    if (line.spoolId) {
      const byId = spools.find((s) => s.id === line.spoolId)
      if (byId) {
        return {
          ...line,
          material: byId.material,
          color: byId.color,
          costPerKg: byId.costPerKg,
          spoolId: byId.id,
        }
      }
    }
    const matched = matchSpool(spools, line.material, line.color)
    if (matched) {
      return {
        ...line,
        spoolId: matched.id,
        costPerKg: matched.costPerKg,
        material: matched.material,
        color: matched.color,
      }
    }
    return line
  })
}

export function enrichPlatesFromStock(
  plates: TemplatePlate[],
  spools: FilamentSpool[],
): TemplatePlate[] {
  return plates.map((p) => ({
    ...p,
    grams: enrichGramsFromStock(p.grams, spools),
  }))
}

export function spoolLabel(s: FilamentSpool): string {
  const brand = s.brand?.trim() ? `${s.brand.trim()} · ` : ''
  return `${brand}${s.material} ${s.color} (${s.remainingGrams.toFixed(0)}g · ${s.costPerKg}₺/kg)`
}

export const COMMON_FILAMENT_BRANDS = [
  'Bambu Lab',
  'eSun',
  'Polymaker',
  'Sunlu',
  'Creality',
  'Prusament',
  'Eryone',
  'Overture',
] as const

export function missingStockLines(
  plates: TemplatePlate[],
  spools: FilamentSpool[],
): string[] {
  const missing: string[] = []
  for (const p of enrichPlatesFromStock(plates, spools)) {
    for (const g of p.grams) {
      if (!g.spoolId || g.costPerKg == null) {
        const label = `${g.material} ${g.color}`
        if (!missing.includes(label)) missing.push(label)
      }
    }
  }
  return missing
}
