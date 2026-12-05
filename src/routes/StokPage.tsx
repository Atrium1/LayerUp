import { useState } from 'react'
import type { FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { applyStockMovement } from '../lib/stock'
import { addConsumable, adjustConsumableQty } from '../lib/consumables'
import { id, nowIso } from '../lib/id'
import { COMMON_FILAMENT_BRANDS } from '../lib/stockPricing'
import { useI18n } from '../i18n/I18nProvider'
import type { ConsumableCategory } from '../types'
import { EmptyState } from '../components/EmptyState'

export function StokPage() {
  const { t } = useI18n()
  const { profile } = useProfile()
  const [tab, setTab] = useState<'filament' | 'consumables'>('filament')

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

  const consumables = useLiveQuery(
    async () =>
      profile
        ? db.consumables
            .where('workshopId')
            .equals(profile.workshopId)
            .filter((c) => !c.archivedAt)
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

  const [cName, setCName] = useState('')
  const [cCat, setCCat] = useState<ConsumableCategory>('packaging')
  const [cQty, setCQty] = useState(10)
  const [cLow, setCLow] = useState(5)
  const [cCost, setCCost] = useState(0)
  const [cDefault, setCDefault] = useState(false)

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

  async function onAddConsumable(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    await addConsumable({
      workshopId: profile.workshopId,
      name: cName,
      category: cCat,
      qty: cQty,
      lowStockQty: cLow,
      unitCost: cCost || null,
      defaultPackaging: cDefault,
    })
    setCName('')
    setCDefault(false)
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-moss">{t('stockTitle')}</h2>
        <p className="text-sm text-ink/60">{t('stockHint')}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={tab === 'filament' ? 'btn-primary !py-2' : 'btn-secondary !py-2'}
          onClick={() => setTab('filament')}
        >
          {t('stockTabFilament')}
        </button>
        <button
          type="button"
          className={tab === 'consumables' ? 'btn-primary !py-2' : 'btn-secondary !py-2'}
          onClick={() => setTab('consumables')}
        >
          {t('stockTabConsumables')}
        </button>
      </div>

      {tab === 'filament' && (
        <>
          <datalist id="filament-brands">
            {COMMON_FILAMENT_BRANDS.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>

          <div className="space-y-2">
            {(spools ?? []).length === 0 && (
              <EmptyState
                title={t('stockTitle')}
                body={t('emptyStockBody')}
                ctaLabel={t('emptyStockCta')}
                onCta={() =>
                  document.getElementById('stock-add-filament')?.scrollIntoView({
                    behavior: 'smooth',
                  })
                }
              />
            )}
            {(spools ?? []).map((s) => {
              const low = s.remainingGrams <= s.lowStockGrams
              return (
                <div key={s.id} className="card-panel p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold break-words">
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
                        placeholder={t('stockBrand')}
                      />
                      <button
                        type="button"
                        className="btn-primary !w-auto !py-2 px-3 text-xs"
                        onClick={() => void saveBrand(s.id)}
                      >
                        {t('save')}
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
                      {t('stockEditBrand')}
                    </button>
                  )}

                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      className="btn-secondary btn-icon !py-2 text-xs"
                      aria-label="+100g"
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
                      className="btn-secondary btn-icon !py-2 text-xs"
                      aria-label="-50g"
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
                      {t('stockArchive')}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          <form
            id="stock-add-filament"
            className="card-panel space-y-2 p-4"
            onSubmit={addFilament}
          >
            <h3 className="font-semibold">{t('stockAdd')}</h3>
            <div className="field">
              <label>{t('stockBrand')}</label>
              <input
                list="filament-brands"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Bambu Lab, eSun…"
                required
              />
            </div>
            <div className="field">
              <label>{t('stockMaterial')}</label>
              <input value={material} onChange={(e) => setMaterial(e.target.value)} required />
            </div>
            <div className="field">
              <label>{t('stockColor')}</label>
              <input value={color} onChange={(e) => setColor(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="field">
                <label>{t('stockGrams')}</label>
                <input
                  type="number"
                  value={grams}
                  onChange={(e) => setGrams(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label>{t('stockPerKg')}</label>
                <input
                  type="number"
                  value={costPerKg}
                  onChange={(e) => setCost(Number(e.target.value))}
                />
              </div>
            </div>
            <button type="submit" className="btn-primary">
              {t('save')}
            </button>
          </form>
        </>
      )}

      {tab === 'consumables' && (
        <>
          <h3 className="font-semibold text-moss">{t('consumablesTitle')}</h3>
          <div className="space-y-2">
            {(consumables ?? []).length === 0 && (
              <EmptyState
                title={t('consumablesTitle')}
                body={t('emptyConsumablesBody')}
                ctaLabel={t('emptyConsumablesCta')}
                onCta={() =>
                  document.getElementById('stock-add-consumable')?.scrollIntoView({
                    behavior: 'smooth',
                  })
                }
              />
            )}
            {(consumables ?? []).map((c) => {
              const low = c.qty <= c.lowStockQty
              return (
                <div key={c.id} className="card-panel space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold break-words">{c.name}</div>
                      <div className="text-xs text-ink/60">
                        {c.category}
                        {c.defaultPackaging ? ` · ${t('consumablesDefaultPack')}` : ''}
                      </div>
                    </div>
                    <span className={`chip ${low ? 'warn' : ''}`}>{c.qty} pcs</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      className="btn-secondary btn-icon !py-2 text-xs"
                      aria-label="+1"
                      onClick={() =>
                        profile && void adjustConsumableQty(profile.workshopId, c.id, 1)
                      }
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-icon !py-2 text-xs"
                      aria-label="+5"
                      onClick={() =>
                        profile && void adjustConsumableQty(profile.workshopId, c.id, 5)
                      }
                    >
                      +5
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-icon !py-2 text-xs"
                      aria-label="-1"
                      onClick={() =>
                        profile && void adjustConsumableQty(profile.workshopId, c.id, -1)
                      }
                    >
                      −1
                    </button>
                    <button
                      type="button"
                      className="btn-secondary !py-2 text-xs"
                      onClick={() =>
                        void db.consumables.update(c.id, {
                          archivedAt: nowIso(),
                          updatedAt: nowIso(),
                        })
                      }
                    >
                      {t('consumablesArchive')}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          <form
            id="stock-add-consumable"
            className="card-panel space-y-2 p-4"
            onSubmit={onAddConsumable}
          >
            <h3 className="font-semibold">{t('consumablesAdd')}</h3>
            <div className="field">
              <label>{t('consumablesName')}</label>
              <input value={cName} onChange={(e) => setCName(e.target.value)} required />
            </div>
            <div className="field">
              <label>{t('consumablesCategory')}</label>
              <select
                value={cCat}
                onChange={(e) => setCCat(e.target.value as ConsumableCategory)}
              >
                <option value="packaging">{t('consumablesPackaging')}</option>
                <option value="spare">{t('consumablesSpare')}</option>
                <option value="other">{t('consumablesOther')}</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="field">
                <label>{t('consumablesQty')}</label>
                <input
                  type="number"
                  value={cQty}
                  onChange={(e) => setCQty(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label>{t('consumablesLow')}</label>
                <input
                  type="number"
                  value={cLow}
                  onChange={(e) => setCLow(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label>{t('consumablesUnitCost')}</label>
                <input
                  type="number"
                  value={cCost}
                  onChange={(e) => setCCost(Number(e.target.value))}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={cDefault}
                onChange={(e) => setCDefault(e.target.checked)}
              />
              {t('consumablesDefaultPack')}
            </label>
            <button type="submit" className="btn-primary">
              {t('save')}
            </button>
          </form>
        </>
      )}
    </div>
  )
}
