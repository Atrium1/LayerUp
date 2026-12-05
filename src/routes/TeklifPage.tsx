import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile, useLiveCost } from '../hooks/useWorkshop'
import { calculateQuote } from '../lib/costing'
import { QuoteBreakdownView } from '../components/QuoteBreakdownView'
import { MultiPlateEditor, emptyPlate } from '../components/MultiPlateEditor'
import { PlateSummaryTable } from '../components/PlateSummaryTable'
import {
  buildWhatsAppQuoteText,
  downloadQuotePdf,
  openWhatsApp,
  type QuoteShareCopy,
} from '../lib/quoteShare'
import type { EnMessages } from '../i18n/locales/en'
import { schedulePlates } from '../lib/schedule'
import {
  enrichPlatesFromStock,
  missingStockLines,
} from '../lib/stockPricing'
import { DEFAULT_CHECKLIST } from '../lib/defaults'
import { id, nowIso } from '../lib/id'
import type { ProductTemplate, TemplatePlate } from '../types'
import { createJobFromTemplate } from '../lib/jobs'
import { useI18n } from '../i18n/I18nProvider'

export function TeklifPage() {
  const { t } = useI18n()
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
  const [productName, setProductName] = useState(() => t('quoteDefaultName'))

  const shareCopy: QuoteShareCopy = useMemo(
    () => ({
      hello: (name) => t('shareHello', { name: name ? ` ${name}` : '' }),
      title: (product) => t('shareTitle', { product }),
      price: (price) => t('sharePrice', { price }),
      hours: (hours) => t('shareHours', { hours }),
      filament: (grams) => t('shareFilament', { grams }),
      delivery: (date) => t('shareDelivery', { date }),
      rush: (pct) => t('shareRush', { pct }),
      platesHeader: t('sharePlates'),
      lineItems: t('shareLineItems'),
      closing: t('shareClosing'),
      pdfTitle: t('sharePdfTitle'),
      pdfPrice: (price) => t('sharePdfPrice', { price }),
      pdfHours: (hours) => t('sharePdfHours', { hours }),
      pdfDelivery: (date) => t('sharePdfDelivery', { date }),
      pdfBreakdown: t('sharePdfBreakdown'),
      lineLabel: (key) => {
        try {
          return t(key as keyof EnMessages)
        } catch {
          return key
        }
      },
    }),
    [t],
  )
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
        name: productName.trim() || t('productNew'),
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
      setMsg(t('quoteTemplateSaved'))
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
          name: productName.trim() || t('quoteFallbackName'),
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
        <h2 className="text-xl font-bold text-moss">{t('quoteTitle')}</h2>
        <p className="text-sm text-ink/60">{t('quoteHint')}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={mode === 'slicer' ? 'btn-primary' : 'btn-secondary'}
          onClick={() => setMode('slicer')}
        >
          {t('quoteSlicer')}
        </button>
        <button
          type="button"
          className={mode === 'template' ? 'btn-primary' : 'btn-secondary'}
          onClick={() => setMode('template')}
        >
          {t('quoteTemplate')}
        </button>
      </div>

      {mode === 'template' ? (
        <div className="field">
          <label>{t('quoteSelectTemplate')}</label>
          <select
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
          >
            <option value="">{t('quoteSelect')}</option>
            {(templates ?? []).map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name} ({tpl.plates.length} {t('plates')})
              </option>
            ))}
          </select>
        </div>
      ) : (
        <>
          <div className="field">
            <label>{t('quoteProductName')}</label>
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
              <label>{t('quoteAmsWaste')}</label>
              <input
                type="number"
                step="0.01"
                value={ams}
                onChange={(e) => setAms(Number(e.target.value))}
              />
            </div>
            <div className="field !mb-0">
              <label>{t('quotePackaging')}</label>
              <input
                type="number"
                value={packaging}
                onChange={(e) => setPackaging(Number(e.target.value))}
              />
            </div>
            <div className="field !mb-0">
              <label>{t('quoteLaborMin')}</label>
              <input
                type="number"
                value={laborMin}
                onChange={(e) => setLaborMin(Number(e.target.value))}
              />
            </div>
            <div className="field !mb-0">
              <label>{t('quoteMargin')}</label>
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
          {template.plates.length} {t('plates')} · AMS %{Math.round(template.amsWastePct * 100)} ·
          {template.packagingCost} ₺
        </p>
      )}

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={rush} onChange={(e) => setRush(e.target.checked)} />
        {t('quoteRush')} (+%{Math.round((settings?.rushPct ?? 0.25) * 100)})
      </label>

      {missing.length > 0 && (
        <div className="card-panel space-y-1 p-3">
          <p className="chip warn">{t('quoteMissingStock')}</p>
          <p className="text-sm text-ink/70">{missing.join(', ')}</p>
          <Link to="/stok" className="text-sm font-semibold text-leaf">
            {t('quoteAddStock')}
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
        <p className="text-sm text-ink/60">
          {t('quoteDelivery')} {delivery}
        </p>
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
                  copy: shareCopy,
                }),
              )
            }
          >
            {t('quoteWhatsApp')}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              void downloadQuotePdf({
                productName: displayName,
                quote,
                deliveryEstimate: delivery,
                copy: shareCopy,
              })
            }
          >
            {t('quotePdf')}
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
            {t('quoteSaveTemplate')}
          </button>
        )}
        <button
          type="button"
          className="btn-primary"
          disabled={busy || (!template && mode === 'template') || workingPlates.length === 0}
          onClick={() => void createJob()}
        >
          {busy ? '…' : t('quoteCreateJob')}
        </button>
      </div>
    </div>
  )
}
