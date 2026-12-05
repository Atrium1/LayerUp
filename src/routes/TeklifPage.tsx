import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile, useLiveCost } from '../hooks/useWorkshop'
import { calculateQuote } from '../lib/costing'
import { QuoteBreakdownView } from '../components/QuoteBreakdownView'
import { MultiPlateEditor, emptyPlate } from '../components/MultiPlateEditor'
import { PlateSummaryTable } from '../components/PlateSummaryTable'
import { buildWhatsAppQuoteText, downloadQuotePdf, openWhatsApp } from '../lib/quoteShare'
import { schedulePlates } from '../lib/schedule'
import {
  enrichPlatesFromStock,
  missingStockLines,
} from '../lib/stockPricing'
import { DEFAULT_CHECKLIST } from '../lib/defaults'
import { id, nowIso } from '../lib/id'
import type { ProductTemplate, TemplatePlate } from '../types'
import { createJobFromTemplate } from '../lib/jobs'

export function TeklifPage() {
  const { profile } = useProfile()
  const navigate = useNavigate()
  const settings = useLiveCost(profile?.workshopId)

  const templates = useLiveQuery(
    async () =>
      profile
        ? db.templates
            .where('workshopId')
            .equals(profile.workshopId)
            .filter((t) => !t.archivedAt)
            .toArray()
        : [],
    [profile?.workshopId],
  )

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

  const [mode, setMode] = useState<'slicer' | 'template'>('slicer')
  const [templateId, setTemplateId] = useState('')
  const [productName, setProductName] = useState('Müşteri ürünü')
  const [plates, setPlates] = useState<TemplatePlate[]>(() => [emptyPlate(0, [])])
  const [rush, setRush] = useState(false)
  const [packaging, setPackaging] = useState(20)
  const [laborMin, setLaborMin] = useState(20)
  const [ams, setAms] = useState(0.08)
  const [margin, setMargin] = useState(0.35)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  // Seed first plate with stock when spools load once
  const activeSpools = spools ?? []
  const template = templates?.find((t) => t.id === templateId)

  const workingPlates = useMemo(() => {
    if (mode === 'template' && template) {
      return enrichPlatesFromStock(template.plates, activeSpools)
    }
    return enrichPlatesFromStock(plates, activeSpools)
  }, [mode, template, plates, activeSpools])

  const amsWaste =
    mode === 'template' && template ? template.amsWastePct : ams
  const packCost =
    mode === 'template' && template ? template.packagingCost : packaging
  const labor =
    mode === 'template' && template ? template.laborMinutes : laborMin
  const marginPct =
    mode === 'template' && template
      ? (template.marginOverride ?? settings?.defaultMarginPct ?? 0.35)
      : margin

  const missing = missingStockLines(workingPlates, activeSpools)

  const quote = useMemo(() => {
    if (!settings) return null
    return calculateQuote({
      plates: workingPlates,
      amsWastePct: amsWaste,
      packagingCost: packCost,
      laborMinutes: labor,
      marginPct,
      rushApplied: rush,
      settings,
    })
  }, [settings, workingPlates, amsWaste, packCost, labor, marginPct, rush])

  const delivery = useMemo(() => {
    if (!settings || !quote) return undefined
    const sched = schedulePlates(
      workingPlates.map((p, i) => ({
        id: String(i),
        hours: p.hours,
        name: p.name,
      })),
      {
        workHoursPerDay: settings.workHoursPerDay,
        continuousPrinting: settings.continuousPrinting,
        plateChangeoverMin: settings.plateChangeoverMin,
        packingBufferDays: settings.packingBufferDays,
      },
    )
    return sched.suggestedDelivery
  }, [settings, quote, workingPlates])

  const displayName =
    mode === 'template' && template ? template.name : productName

  async function saveAsTemplate() {
    if (!profile) return
    setBusy(true)
    setMsg(null)
    try {
      const row: ProductTemplate = {
        id: id(),
        workshopId: profile.workshopId,
        name: productName.trim() || 'Yeni ürün',
        plates: workingPlates,
        amsWastePct: ams,
        packagingCost: packaging,
        laborMinutes: laborMin,
        marginOverride: margin,
        checklistDefault: DEFAULT_CHECKLIST.map((c) => ({ ...c, done: false })),
        isCatalogVisible: false,
        catalogPrice: null,
        archivedAt: null,
        updatedAt: nowIso(),
      }
      await db.templates.add(row)
      setMsg('Şablon kaydedildi')
      setMode('template')
      setTemplateId(row.id)
    } finally {
      setBusy(false)
    }
  }

  async function createJob() {
    if (!profile || !settings) return
    setBusy(true)
    setMsg(null)
    try {
      let tpl = template
      if (mode === 'slicer' || !tpl) {
        const row: ProductTemplate = {
          id: id(),
          workshopId: profile.workshopId,
          name: productName.trim() || 'Teklif ürünü',
          plates: workingPlates,
          amsWastePct: ams,
          packagingCost: packaging,
          laborMinutes: laborMin,
          marginOverride: margin,
          checklistDefault: DEFAULT_CHECKLIST.map((c) => ({ ...c, done: false })),
          isCatalogVisible: false,
          catalogPrice: null,
          archivedAt: null,
          updatedAt: nowIso(),
        }
        await db.templates.add(row)
        tpl = row
      } else {
        // refresh template plates with stock-enriched data for this job path
        tpl = { ...tpl, plates: workingPlates }
      }
      const { job } = await createJobFromTemplate({
        workshopId: profile.workshopId,
        template: tpl,
        rushApplied: rush,
      })
      navigate(`/isler/${job.id}`)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-moss">Teklif</h2>
        <p className="text-sm text-ink/60">
          Slicer’daki plate / renk / gram / süreyi gir. Filament fiyatı stoktan gelir.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={mode === 'slicer' ? 'btn-primary' : 'btn-secondary'}
          onClick={() => setMode('slicer')}
        >
          Slicer girişi
        </button>
        <button
          type="button"
          className={mode === 'template' ? 'btn-primary' : 'btn-secondary'}
          onClick={() => setMode('template')}
        >
          Kayıtlı şablon
        </button>
      </div>

      {mode === 'template' ? (
        <div className="field">
          <label>Ürün şablonu</label>
          <select
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
          >
            <option value="">Seç…</option>
            {(templates ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.plates.length} plate)
              </option>
            ))}
          </select>
        </div>
      ) : (
        <>
          <div className="field">
            <label>Ürün / müşteri adı</label>
            <input
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
            />
          </div>

          <MultiPlateEditor
            plates={plates}
            spools={activeSpools}
            onChange={setPlates}
          />

          <div className="card-panel grid grid-cols-2 gap-2 p-3">
            <div className="field !mb-0">
              <label>AMS fire</label>
              <input
                type="number"
                step="0.01"
                value={ams}
                onChange={(e) => setAms(Number(e.target.value))}
              />
            </div>
            <div className="field !mb-0">
              <label>Paket ₺</label>
              <input
                type="number"
                value={packaging}
                onChange={(e) => setPackaging(Number(e.target.value))}
              />
            </div>
            <div className="field !mb-0">
              <label>İşçilik dk</label>
              <input
                type="number"
                value={laborMin}
                onChange={(e) => setLaborMin(Number(e.target.value))}
              />
            </div>
            <div className="field !mb-0">
              <label>Kâr (0.35)</label>
              <input
                type="number"
                step="0.01"
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
              />
            </div>
          </div>
        </>
      )}

      {mode === 'template' && template && (
        <p className="text-sm text-ink/60">
          {template.plates.length} plate · AMS %{Math.round(template.amsWastePct * 100)} ·
          paket {template.packagingCost} ₺
        </p>
      )}

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={rush} onChange={(e) => setRush(e.target.checked)} />
        Ekspres / acil (+%{Math.round((settings?.rushPct ?? 0.25) * 100)})
      </label>

      {missing.length > 0 && (
        <div className="card-panel space-y-1 p-3">
          <p className="chip warn">Stokta fiyatı olmayan filament</p>
          <p className="text-sm text-ink/70">{missing.join(', ')}</p>
          <Link to="/stok" className="text-sm font-semibold text-leaf">
            Stoka filament ekle →
          </Link>
        </div>
      )}

      {workingPlates.length > 0 && settings && (
        <PlateSummaryTable
          plates={workingPlates}
          amsWastePct={amsWaste}
          failureBufferPct={settings.failureBufferPct}
        />
      )}

      {quote && <QuoteBreakdownView quote={quote} />}
      {delivery && (
        <p className="text-sm text-ink/60">Teslim önerisi: {delivery}</p>
      )}

      {msg && <p className="chip">{msg}</p>}

      {quote && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              openWhatsApp(
                buildWhatsAppQuoteText({
                  productName: displayName,
                  quote,
                  deliveryEstimate: delivery,
                  plateLines: workingPlates.map(
                    (p, i) =>
                      `${p.name || `Plate ${i + 1}`}: ${p.hours}s, ${p.grams
                        .map((g) => `${g.color} ${g.grams}g`)
                        .join(' + ')}`,
                  ),
                }),
              )
            }
          >
            WhatsApp
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              void downloadQuotePdf({
                productName: displayName,
                quote,
                deliveryEstimate: delivery,
              })
            }
          >
            PDF
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2">
        {mode === 'slicer' && (
          <button
            type="button"
            className="btn-secondary"
            disabled={busy || workingPlates.length === 0}
            onClick={() => void saveAsTemplate()}
          >
            Şablon olarak kaydet
          </button>
        )}
        <button
          type="button"
          className="btn-primary"
          disabled={busy || (!template && mode === 'template') || workingPlates.length === 0}
          onClick={() => void createJob()}
        >
          {busy ? '…' : 'İşe çevir + planla'}
        </button>
      </div>
    </div>
  )
}
