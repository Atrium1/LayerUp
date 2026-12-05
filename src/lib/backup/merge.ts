/** Last-write-wins by updatedAt, then createdAt. */
export function pickNewer<T extends Record<string, unknown>>(
  local: T,
  incoming: T,
): T {
  const localTs = rowTimestamp(local)
  const incomingTs = rowTimestamp(incoming)
  if (incomingTs > localTs) return incoming
  return local
}

export function rowTimestamp(row: Record<string, unknown>): number {
  const u = row.updatedAt ?? row.createdAt
  if (typeof u === 'string') {
    const t = Date.parse(u)
    return Number.isNaN(t) ? 0 : t
  }
  return 0
}

export function remapWorkshopId<T extends Record<string, unknown>>(
  row: T,
  localWorkshopId: string,
): T {
  if ('workshopId' in row) {
    return { ...row, workshopId: localWorkshopId }
  }
  return row
}

export function mergeByIdLww<T extends Record<string, unknown> & { id: string }>(
  localRows: T[],
  incomingRows: T[],
  localWorkshopId: string,
): T[] {
  const map = new Map<string, T>()
  for (const row of localRows) {
    map.set(row.id, row)
  }
  for (const raw of incomingRows) {
    const incoming = remapWorkshopId(raw, localWorkshopId) as T
    const existing = map.get(incoming.id)
    if (!existing) {
      map.set(incoming.id, incoming)
    } else {
      map.set(incoming.id, pickNewer(existing, incoming))
    }
  }
  return [...map.values()]
}

/** Append-only: skip ids that already exist. */
export function mergeAppendById<T extends { id: string }>(
  localRows: T[],
  incomingRows: T[],
  remap?: (row: T) => T,
): T[] {
  const ids = new Set(localRows.map((r) => r.id))
  const out = [...localRows]
  for (const raw of incomingRows) {
    const row = remap ? remap(raw) : raw
    if (!ids.has(row.id)) {
      ids.add(row.id)
      out.push(row)
    }
  }
  return out
}
