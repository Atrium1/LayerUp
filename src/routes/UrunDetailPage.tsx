import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { DEFAULT_CHECKLIST } from '../lib/defaults'
import { id, nowIso } from '../lib/id'
import type { ProductTemplate, TemplatePlate } from '../types'
import { templatePriceSuggestion } from '../lib/profit'
import { MultiPlateEditor, emptyPlate } from '../components/MultiPlateEditor'
import { enrichPlatesFromStock } from '../lib/stockPricing'

export function UrunDetailPage() {
  const { id: routeId } = useParams()
  const isNew = routeId === 'yeni'
  const navigate = useNavigate()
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

  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [plates, setPlates] = useState<TemplatePlate[]>([emptyPlate(0, [])])
  const [amsWastePct, setAms] = useState(0.08)
  const [packagingCost, setPack] = useState(20)
  const [laborMinutes, setLabor] = useState(20)
  const [isCatalogVisible, setCatalog] = useState(false)
  const [catalogPrice, setCatalogPrice] = useState<number | ''>('')
  const [suggestion, setSuggestion] = useState<string | null>(null)

  useEffect(() => {
    if (isNew || !routeId) return
    void db.templates.get(routeId).then((t) => {
      if (!t) return
      setName(t.name)
      setNotes(t.notes ?? '')
      setPlates(t.plates)
      setAms(t.amsWastePct)
      setPack(t.packagingCost)
      setLabor(t.laborMinutes)
      setCatalog(t.isCatalogVisible)
      setCatalogPrice(t.catalogPrice ?? '')
    })
    void templatePriceSuggestion(routeId).then((s) => {
      if (s) {
        setSuggestion(
          `${s.sampleSize} iş ort. maliyet ${s.avgActualCost.toFixed(0)} ₺ · önerilen katalog ${s.suggestedCatalogPrice} ₺`,
        )
      }
    })
  }, [isNew, routeId])

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    const ts = nowIso()
    const priced = enrichPlatesFromStock(plates, spools ?? [])
    const row: ProductTemplate = {
      id: isNew ? id() : routeId!,
      workshopId: profile.workshopId,
      name: name.trim() || 'İsimsiz ürün',
      notes,
      plates: priced,
      amsWastePct,
      packagingCost,
      laborMinutes,
      marginOverride: null,
      checklistDefault: DEFAULT_CHECKLIST.map((c) => ({ ...c, done: false })),
      isCatalogVisible,
      catalogPrice: catalogPrice === '' ? null : Number(catalogPrice),
      archivedAt: null,
      updatedAt: ts,
    }
    await db.templates.put(row)
    navigate(`/urunler/${row.id}`)
  }

  async function duplicate() {
    if (!profile || isNew || !routeId) return
    const t = await db.templates.get(routeId)
    if (!t) return
    const copy: ProductTemplate = {
      ...t,
      id: id(),
      name: `${t.name} (kopya)`,
      updatedAt: nowIso(),
    }
    await db.templates.add(copy)
    navigate(`/urunler/${copy.id}`)
  }

  async function archive() {
    if (isNew || !routeId) return
    await db.templates.update(routeId, { archivedAt: nowIso(), updatedAt: nowIso() })
    navigate('/urunler')
  }

  return (
    <form className="space-y-4" onSubmit={save}>
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-moss">{isNew ? 'Yeni ürün' : 'Ürün düzenle'}</h2>
        <Link to="/urunler" className="text-sm text-leaf">
          Liste
        </Link>
      </div>

      {suggestion && <p className="chip">{suggestion}</p>}

      <div className="field">
        <label>Ad</label>
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </div>
      <div className="field">
        <label>Not</label>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </div>

      <p className="text-sm text-ink/60">
        Her plate için süre + stok filament + gram (slicer). Fiyat stoktan alınır.
      </p>
      <MultiPlateEditor plates={plates} spools={spools ?? []} onChange={setPlates} />

      <div className="grid grid-cols-2 gap-2">
        <div className="field">
          <label>AMS fire</label>
          <input
            type="number"
            step="0.01"
            value={amsWastePct}
            onChange={(e) => setAms(Number(e.target.value))}
          />
        </div>
        <div className="field">
          <label>Paket ₺</label>
          <input
            type="number"
            value={packagingCost}
            onChange={(e) => setPack(Number(e.target.value))}
          />
        </div>
        <div className="field">
          <label>İşçilik dk</label>
          <input
            type="number"
            value={laborMinutes}
            onChange={(e) => setLabor(Number(e.target.value))}
          />
        </div>
        <div className="field">
          <label>Katalog fiyat</label>
          <input
            type="number"
            value={catalogPrice}
            onChange={(e) =>
              setCatalogPrice(e.target.value === '' ? '' : Number(e.target.value))
            }
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={isCatalogVisible}
          onChange={(e) => setCatalog(e.target.checked)}
        />
        Müşteri kataloğunda göster
      </label>

      <button type="submit" className="btn-primary">
        Kaydet
      </button>

      {!isNew && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-secondary" onClick={() => void duplicate()}>
            Kopyala
          </button>
          <button type="button" className="btn-secondary" onClick={() => void archive()}>
            Arşivle
          </button>
          <Link
            to={`/isler/yeni?template=${routeId}`}
            className="btn-primary col-span-2 text-center"
          >
            İş oluştur
          </Link>
        </div>
      )}
    </form>
  )
}
