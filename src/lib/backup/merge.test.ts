import { describe, expect, it } from 'vitest'
import { mergeAppendById, mergeByIdLww, pickNewer, remapWorkshopId } from './merge'

describe('backup merge', () => {
  it('picks newer updatedAt', () => {
    const a = { id: '1', updatedAt: '2026-01-01T10:00:00.000Z', v: 1 }
    const b = { id: '1', updatedAt: '2026-01-02T10:00:00.000Z', v: 2 }
    expect(pickNewer(a, b).v).toBe(2)
    expect(pickNewer(b, a).v).toBe(2)
  })

  it('remaps workshopId', () => {
    const row = remapWorkshopId(
      { id: 'x', workshopId: 'remote', name: 'A' },
      'local',
    )
    expect(row.workshopId).toBe('local')
  })

  it('merges by id with LWW and remap', () => {
    const local = [
      { id: 'a', workshopId: 'local', updatedAt: '2026-01-01T00:00:00.000Z', name: 'old' },
    ]
    const incoming = [
      { id: 'a', workshopId: 'remote', updatedAt: '2026-01-03T00:00:00.000Z', name: 'new' },
      { id: 'b', workshopId: 'remote', updatedAt: '2026-01-02T00:00:00.000Z', name: 'added' },
    ]
    const merged = mergeByIdLww(local, incoming, 'local')
    expect(merged).toHaveLength(2)
    expect(merged.find((r) => r.id === 'a')?.name).toBe('new')
    expect(merged.find((r) => r.id === 'b')?.workshopId).toBe('local')
  })

  it('append-only skips existing ids', () => {
    const local = [{ id: '1', n: 1 }]
    const incoming = [
      { id: '1', n: 99 },
      { id: '2', n: 2 },
    ]
    const merged = mergeAppendById(local, incoming)
    expect(merged).toHaveLength(2)
    expect(merged.find((r) => r.id === '1')?.n).toBe(1)
  })
})
