import { useState } from 'react'
import type { FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { applyStockMovement } from '../lib/stock'
import { id, nowIso } from '../lib/id'
import { COMMON_FILAMENT_BRANDS } from '../lib/stockPricing'

export function StokPage() {
  const { profile } = useProfile()
  const spools = useLiveQuery(
    async () =>
      profile
        ? db.spools
            .where('workshopId')
            .equals(profile.workshopId)
            .filter((s) => !s.archivedAt)
            .toArray()
        : [],
    [profile?.workshopId],
  )

  const [brand, setBrand] = useState('Bambu Lab')
  const [material, setMaterial] = useState('PLA')
  const [color, setColor] = useState('')
  const [grams, setGrams] = useState(1000)
  const [costPerKg, setCost] = useState(400)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editBrand, setEditBrand] = useState('')

  async function addFilament(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    await db.spools.add({
      id: id(),
      workshopId: profile.workshopId,
      brand: brand.trim() || undefined,
      material,
      color,
      remainingGrams: grams,
      costPerKg,
      lowStockGrams: 200,
      updatedAt: nowIso(),
    })
    setColor('')
  }

  async function saveBrand(spoolId: string) {
    await db.spools.update(spoolId, {
      brand: editBrand.trim() || undefined,
      updatedAt: nowIso(),
    })
    setEditingId(null)
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-moss">Filament stok</h2>
        <p className="text-sm text-ink/60">Marka, malzeme, renk ve ₺/kg burada tutulur.</p>
      </div>

      <datalist id="filament-brands">
        {COMMON_FILAMENT_BRANDS.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>

      <div className="space-y-2">
        {(spools ?? []).map((s) => {
          const low = s.remainingGrams <= s.lowStockGrams
          return (
            <div key={s.id} className="card-panel p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">
                    {s.brand ? `${s.brand} · ` : ''}
                    {s.material} · {s.color}
                  </div>
                  <div className="text-sm text-ink/60">{s.costPerKg} ₺/kg</div>
                </div>
                <span className={`chip ${low ? 'warn' : ''}`}>
                  {s.remainingGrams.toFixed(0)} g
                </span>
              </div>

              {editingId === s.id ? (
                <div className="mt-3 flex gap-2">
                  <input
                    list="filament-brands"
                    className="flex-1"
                    value={editBrand}
                    onChange={(e) => setEditBrand(e.target.value)}
                    placeholder="Marka"
                  />
                  <button
                    type="button"
                    className="btn-primary !w-auto !py-2 px-3 text-xs"
                    onClick={() => void saveBrand(s.id)}
                  >
                    Kaydet
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="mt-2 text-xs font-semibold text-leaf"
                  onClick={() => {
                    setEditingId(s.id)
                    setEditBrand(s.brand ?? '')
                  }}
                >
                  Markayı düzenle
                </button>
              )}

              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  className="btn-secondary !py-2 text-xs"
                  onClick={() =>
                    profile &&
                    void applyStockMovement({
                      workshopId: profile.workshopId,
                      spoolId: s.id,
                      deltaGrams: 100,
                      reason: 'adjust',
                      note: '+100g',
                    })
                  }
                >
                  +100g
                </button>
                <button
                  type="button"
                  className="btn-secondary !py-2 text-xs"
                  onClick={() =>
                    profile &&
                    void applyStockMovement({
                      workshopId: profile.workshopId,
                      spoolId: s.id,
                      deltaGrams: -50,
                      reason: 'adjust',
                      note: '-50g',
                    })
                  }
                >
                  -50g
                </button>
                <button
                  type="button"
                  className="btn-secondary !py-2 text-xs"
                  onClick={() =>
                    void db.spools.update(s.id, {
                      archivedAt: nowIso(),
                      updatedAt: nowIso(),
                    })
                  }
                >
                  Arşiv
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <form className="card-panel space-y-2 p-4" onSubmit={addFilament}>
        <h3 className="font-semibold">Filament ekle</h3>
        <div className="field">
          <label>Marka</label>
          <input
            list="filament-brands"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Bambu Lab, eSun…"
            required
          />
        </div>
        <div className="field">
          <label>Malzeme</label>
          <input value={material} onChange={(e) => setMaterial(e.target.value)} required />
        </div>
        <div className="field">
          <label>Renk</label>
          <input value={color} onChange={(e) => setColor(e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="field">
            <label>Gram</label>
            <input type="number" value={grams} onChange={(e) => setGrams(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>₺/kg</label>
            <input
              type="number"
              value={costPerKg}
              onChange={(e) => setCost(Number(e.target.value))}
            />
          </div>
        </div>
        <button type="submit" className="btn-primary">
          Ekle
        </button>
      </form>
    </div>
  )
}
