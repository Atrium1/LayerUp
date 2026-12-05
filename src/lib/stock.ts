import type { FilamentSpool, PlateGramLine, StockReason } from '../types'
import { db } from './db/dexie'
import { id, nowIso } from './id'
import { sumPlateGrams } from './costing'
import { notifyLowStockOnce } from './notifications'

export async function applyStockMovement(opts: {
  workshopId: string
  spoolId: string
  deltaGrams: number
  reason: StockReason
  jobId?: string | null
  note?: string
}): Promise<FilamentSpool> {
  const spool = await db.spools.get(opts.spoolId)
  if (!spool) throw new Error('Filament bulunamadı')

  const wasLow = spool.remainingGrams <= spool.lowStockGrams
  const next = Math.max(0, spool.remainingGrams + opts.deltaGrams)
  const updated: FilamentSpool = {
    ...spool,
    remainingGrams: next,
    updatedAt: nowIso(),
  }

  await db.transaction('rw', db.spools, db.stockMovements, async () => {
    await db.spools.put(updated)
    await db.stockMovements.add({
      id: id(),
      workshopId: opts.workshopId,
      spoolId: opts.spoolId,
      jobId: opts.jobId ?? null,
      deltaGrams: opts.deltaGrams,
      reason: opts.reason,
      note: opts.note,
      createdAt: nowIso(),
    })
  })

  if (!wasLow && next <= spool.lowStockGrams) {
    const label = `${spool.brand ? spool.brand + ' ' : ''}${spool.material} ${spool.color}`
    await notifyLowStockOnce(`spool:${spool.id}`, label)
  }

  return updated
}

/** Match gram lines to spools and reserve (negative delta). */
export async function reserveGramsForJob(
  workshopId: string,
  jobId: string,
  grams: PlateGramLine[],
  amsWastePct: number,
  failureBufferPct: number,
): Promise<{ ok: boolean; missing: string[] }> {
  const multiplier = (1 + amsWastePct) * (1 + failureBufferPct)
  const missing: string[] = []
  const needs = new Map<string, { grams: number; label: string }>()

  for (const line of grams) {
    let spool: FilamentSpool | undefined
    if (line.spoolId) {
      spool = await db.spools.get(line.spoolId)
    } else {
      spool = await db.spools
        .where('workshopId')
        .equals(workshopId)
        .filter(
          (s) =>
            !s.archivedAt &&
            s.material.toLowerCase() === line.material.toLowerCase() &&
            s.color.toLowerCase() === line.color.toLowerCase(),
        )
        .first()
    }
    const billed = line.grams * multiplier
    const key = spool?.id ?? `${line.material}-${line.color}`
    const label = `${line.material} ${line.color}`
    const prev = needs.get(key) ?? { grams: 0, label }
    needs.set(key, { grams: prev.grams + billed, label })
    if (!spool || spool.remainingGrams < (needs.get(key)?.grams ?? 0)) {
      if (!missing.includes(label)) missing.push(label)
    }
  }

  if (missing.length) return { ok: false, missing }

  for (const [spoolId, need] of needs) {
    await applyStockMovement({
      workshopId,
      spoolId,
      deltaGrams: -need.grams,
      reason: 'reserve',
      jobId,
    })
  }
  return { ok: true, missing: [] }
}

export async function releaseJobReserves(workshopId: string, jobId: string) {
  const moves = await db.stockMovements
    .where('jobId')
    .equals(jobId)
    .filter((m) => m.reason === 'reserve')
    .toArray()
  for (const m of moves) {
    await applyStockMovement({
      workshopId,
      spoolId: m.spoolId,
      deltaGrams: -m.deltaGrams,
      reason: 'release',
      jobId,
      note: 'Rezervasyon geri alındı',
    })
  }
}

export function estimateJobGrams(plates: { grams: PlateGramLine[] }[]): number {
  return plates.reduce((s, p) => s + sumPlateGrams(p.grams), 0)
}

export async function lowStockSpools(workshopId: string) {
  const all = await db.spools.where('workshopId').equals(workshopId).toArray()
  return all.filter((s) => !s.archivedAt && s.remainingGrams <= s.lowStockGrams)
}
