import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile, useLiveCost } from '../hooks/useWorkshop'
import { calculateQuote, formatTry } from '../lib/costing'
import { id, nowIso } from '../lib/id'
import type { ProductTemplate } from '../types'
import { Logo } from '../components/Logo'
import { useI18n } from '../i18n/I18nProvider'

export function MusteriKatalogPage() {
  const { t } = useI18n()
  const { profile } = useProfile()
  const settings = useLiveCost(profile?.workshopId)
  const templates = useLiveQuery(
    async () =>
      profile
        ? db.templates
            .where('workshopId')
            .equals(profile.workshopId)
            .filter((tpl) => !tpl.archivedAt && tpl.isCatalogVisible)
            .toArray()
        : [],
    [profile?.workshopId],
  )

  const [selected, setSelected] = useState<ProductTemplate | null>(null)
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [qty, setQty] = useState(1)
  const [notes, setNotes] = useState('')
  const [doneId, setDoneId] = useState<string | null>(null)

  async function placeOrder(e: FormEvent) {
    e.preventDefault()
    if (!profile || !selected) return
    const orderId = id()
    await db.customerOrders.add({
      id: orderId,
      workshopId: profile.workshopId,
      templateId: selected.id,
      customerName: customerName.trim() || t('catalogCustomer'),
      customerPhone: phone || undefined,
      quantity: qty,
      notes,
      status: 'pending',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    })
    setDoneId(orderId)
    setSelected(null)
  }

  if (doneId) {
    return (
      <div className="mx-auto max-w-md space-y-4 px-4 py-8">
        <Logo size={36} />
        <p className="card-panel p-4">{t('catalogThanks')}</p>
        <button type="button" className="btn-primary" onClick={() => setDoneId(null)}>
          {t('catalogBack')}
        </button>
        <Link to="/" className="btn-secondary block text-center">
          {t('catalogOperator')}
        </Link>
      </div>
    )
  }

  if (selected && settings) {
    const unit =
      selected.catalogPrice ??
      calculateQuote({
        plates: selected.plates,
        amsWastePct: selected.amsWastePct,
        packagingCost: selected.packagingCost,
        laborMinutes: selected.laborMinutes,
        marginPct: selected.marginOverride ?? settings.defaultMarginPct,
        settings,
      }).finalQuote

    return (
      <form className="mx-auto max-w-md space-y-4 px-4 py-6" onSubmit={placeOrder}>
        <button type="button" className="text-sm text-leaf" onClick={() => setSelected(null)}>
          ← {t('catalogTitle')}
        </button>
        <h1 className="text-2xl font-bold text-moss">{selected.name}</h1>
        <p className="text-lg font-semibold">
          {formatTry(unit)} {t('catalogPerUnit')}
        </p>
        <div className="field">
          <label>{t('catalogYourName')}</label>
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
        </div>
        <div className="field">
          <label>{t('jobPhone')}</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="field">
          <label>{t('catalogQty')}</label>
          <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>{t('catalogNote')}</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </div>
        <p className="text-sm">
          {t('catalogTotal')} {formatTry(unit * qty)}
        </p>
        <button type="submit" className="btn-primary">
          {t('catalogSubmit')}
        </button>
      </form>
    )
  }

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-leaf">
          {t('catalogCustomer')}
        </p>
        <Logo size={40} />
        <p className="mt-2 text-sm text-ink/70">{t('catalogHint')}</p>
      </div>
      {(templates ?? []).length === 0 && (
        <p className="card-panel p-4 text-sm">{t('catalogEmpty')}</p>
      )}
      {(templates ?? []).map((tpl) => {
        const price =
          tpl.catalogPrice ??
          (settings
            ? calculateQuote({
                plates: tpl.plates,
                amsWastePct: tpl.amsWastePct,
                packagingCost: tpl.packagingCost,
                laborMinutes: tpl.laborMinutes,
                marginPct: tpl.marginOverride ?? settings.defaultMarginPct,
                settings,
              }).finalQuote
            : 0)
        return (
          <button
            key={tpl.id}
            type="button"
            className="card-panel w-full p-4 text-left"
            onClick={() => setSelected(tpl)}
          >
            <div className="font-semibold">{tpl.name}</div>
            <div className="text-sm text-moss">{formatTry(price)}</div>
          </button>
        )
      })}
      <Link to="/" className="block text-center text-sm text-ink/50">
        {t('catalogOperator')}
      </Link>
    </div>
  )
}
