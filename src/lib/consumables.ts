import type { Consumable, ConsumableCategory } from '../types'
import { db } from './db/dexie'
import { id, nowIso } from './id'
import { notifyLowStockOnce } from './notifications'

export async function lowStockConsumables(workshopId: string) {
  const all = await db.consumables.where('workshopId').equals(workshopId).toArray()
  return all.filter((c) => !c.archivedAt && c.qty <= c.lowStockQty)
}

export async function adjustConsumableQty(
  workshopId: string,
  consumableId: string,
  delta: number,
) {
  const row = await db.consumables.get(consumableId)
  if (!row || row.workshopId !== workshopId) throw new Error('Consumable not found')
  const wasLow = row.qty <= row.lowStockQty
  const qty = Math.max(0, row.qty + delta)
  const updated: Consumable = { ...row, qty, updatedAt: nowIso() }
  await db.consumables.put(updated)
  if (!wasLow && qty <= row.lowStockQty) {
    await notifyLowStockOnce(`cons:${row.id}`, row.name)
  }
  return updated
}

export async function addConsumable(opts: {
  workshopId: string
  name: string
  category: ConsumableCategory
  qty: number
  lowStockQty?: number
  unitCost?: number | null
  defaultPackaging?: boolean
}) {
  const row: Consumable = {
    id: id(),
    workshopId: opts.workshopId,
    name: opts.name.trim(),
    category: opts.category,
    qty: opts.qty,
    unit: 'pcs',
    lowStockQty: opts.lowStockQty ?? 5,
    unitCost: opts.unitCost ?? null,
    defaultPackaging: !!opts.defaultPackaging,
    archivedAt: null,
    updatedAt: nowIso(),
  }
  if (row.defaultPackaging) {
    const others = await db.consumables
      .where('workshopId')
      .equals(opts.workshopId)
      .filter((c) => !!c.defaultPackaging && !c.archivedAt)
      .toArray()
    for (const o of others) {
      await db.consumables.update(o.id, { defaultPackaging: false, updatedAt: nowIso() })
    }
  }
  await db.consumables.add(row)
  return row
}

/** Decrement default packaging by 1 when job is marked delivered and had packaging cost. */
export async function consumeDefaultPackagingOnDeliver(
  workshopId: string,
  packagingCost: number,
) {
  if (packagingCost <= 0) return
  const pack = await db.consumables
    .where('workshopId')
    .equals(workshopId)
    .filter((c) => !c.archivedAt && !!c.defaultPackaging)
    .first()
  if (!pack || pack.qty <= 0) return
  await adjustConsumableQty(workshopId, pack.id, -1)
}
