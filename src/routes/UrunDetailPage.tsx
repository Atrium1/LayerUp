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
import { useI18n } from '../i18n/I18nProvider'

export function UrunDetailPage() {
  const { t } = useI18n()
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
    void db.templates.get(routeId).then((tpl) => {
      if (!tpl) return
      setName(tpl.name)
      setNotes(tpl.notes ?? '')
      setPlates(tpl.plates)
      setAms(tpl.amsWastePct)
      setPack(tpl.packagingCost)
      setLabor(tpl.laborMinutes)
      setCatalog(tpl.isCatalogVisible)
      setCatalogPrice(tpl.catalogPrice ?? '')
    })
    void templatePriceSuggestion(routeId).then((s) => {
      if (s) {
        setSuggestion(
          `${s.sampleSize} · ${s.avgActualCost.toFixed(0)} ₺ · ${s.suggestedCatalogPrice} ₺`,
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
      name: name.trim() || '—',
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
    const tpl = await db.templates.get(routeId)
    if (!tpl) return
    const copy: ProductTemplate = {
      ...tpl,
      id: id(),
      name: `${tpl.name} (copy)`,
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
        <h2 className="text-xl font-bold text-moss">
          {isNew ? t('productNew') : t('productEdit')}
        </h2>
        <Link to="/urunler" className="text-sm text-leaf">
          {t('list')}
        </Link>
      </div>

      {suggestion && <p className="chip">{suggestion}</p>}

      <div className="field">
        <label>{t('productName')}</label>
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </div>
      <div className="field">
        <label>{t('productNotes')}</label>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      </div>

      <p className="text-sm text-ink/60">{t('productPlateHint')}</p>
      <MultiPlateEditor plates={plates} spools={spools ?? []} onChange={setPlates} />

      <div className="grid grid-cols-2 gap-2">
        <div className="field">
          <label>{t('quoteAmsWaste')}</label>
          <input
            type="number"
            step="0.01"
            value={amsWastePct}
            onChange={(e) => setAms(Number(e.target.value))}
          />
        </div>
        <div className="field">
          <label>{t('quotePackaging')}</label>
          <input
            type="number"
            value={packagingCost}
            onChange={(e) => setPack(Number(e.target.value))}
          />
        </div>
        <div className="field">
          <label>{t('quoteLaborMin')}</label>
          <input
            type="number"
            value={laborMinutes}
            onChange={(e) => setLabor(Number(e.target.value))}
          />
        </div>
        <div className="field">
          <label>{t('productCatalogPrice')}</label>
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
        {t('productCatalogShow')}
      </label>

      <button type="submit" className="btn-primary">
        {t('save')}
      </button>

      {!isNew && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-secondary" onClick={() => void duplicate()}>
            {t('productDuplicate')}
          </button>
          <button type="button" className="btn-secondary" onClick={() => void archive()}>
            {t('productArchive')}
          </button>
          <Link
            to={`/isler/yeni?template=${routeId}`}
            className="btn-primary col-span-2 text-center"
          >
            {t('productCreateJob')}
          </Link>
        </div>
      )}
    </form>
  )
}
