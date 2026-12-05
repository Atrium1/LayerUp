import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { createJobFromTemplate } from '../lib/jobs'
import { id, nowIso } from '../lib/id'
import { useI18n } from '../i18n/I18nProvider'

export function IsYeniPage() {
  const { t } = useI18n()
  const { profile } = useProfile()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const templates = useLiveQuery(
    async () =>
      profile
        ? db.templates
            .where('workshopId')
            .equals(profile.workshopId)
            .filter((tpl) => !tpl.archivedAt)
            .toArray()
        : [],
    [profile?.workshopId],
  )

  const [templateId, setTemplateId] = useState(params.get('template') ?? '')
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [delivery, setDelivery] = useState<'pickup' | 'cargo'>('pickup')
  const [address, setAddress] = useState('')
  const [rush, setRush] = useState(params.get('rush') === '1')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const tpl = params.get('template')
    if (tpl) setTemplateId(tpl)
  }, [params])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    const template = templates?.find((tpl) => tpl.id === templateId)
    if (!template) {
      setError(t('jobSelectTemplate'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      let customerId: string | null = null
      if (customerName.trim()) {
        customerId = id()
        await db.customers.add({
          id: customerId,
          workshopId: profile.workshopId,
          name: customerName.trim(),
          phone: phone || undefined,
          updatedAt: nowIso(),
        })
      }
      const { job } = await createJobFromTemplate({
        workshopId: profile.workshopId,
        template,
        customerId,
        customerName: customerName.trim() || undefined,
        rushApplied: rush,
        delivery,
        address,
      })
      navigate(`/isler/${job.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <h2 className="text-xl font-bold text-moss">{t('jobNew')}</h2>
      {error && <p className="chip danger">{error}</p>}

      <div className="field">
        <label>{t('jobTemplate')}</label>
        <select
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value)}
          required
        >
          <option value="">{t('quoteSelect')}</option>
          {(templates ?? []).map((tpl) => (
            <option key={tpl.id} value={tpl.id}>
              {tpl.name}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label>{t('jobCustomer')}</label>
        <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
      </div>
      <div className="field">
        <label>{t('jobPhone')}</label>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <div className="field">
        <label>{t('jobDelivery')}</label>
        <select
          value={delivery}
          onChange={(e) => setDelivery(e.target.value as 'pickup' | 'cargo')}
        >
          <option value="pickup">{t('jobPickup')}</option>
          <option value="cargo">{t('jobCargo')}</option>
        </select>
      </div>
      {delivery === 'cargo' && (
        <div className="field">
          <label>{t('jobAddress')}</label>
          <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} />
        </div>
      )}
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={rush} onChange={(e) => setRush(e.target.checked)} />
        {t('jobExpress')}
      </label>

      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? t('jobCreating') : t('jobCreate')}
      </button>
    </form>
  )
}
