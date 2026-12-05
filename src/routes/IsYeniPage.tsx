import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { createJobFromTemplate } from '../lib/jobs'
import { id, nowIso } from '../lib/id'
import { useI18n } from '../i18n/I18nProvider'
import { listPrinters } from '../lib/printers'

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

  const printers = useLiveQuery(
    async () => (profile ? listPrinters(profile.workshopId) : []),
    [profile?.workshopId],
  )

  const customers = useLiveQuery(
    async () =>
      profile
        ? db.customers.where('workshopId').equals(profile.workshopId).toArray()
        : [],
    [profile?.workshopId],
  )

  const [templateId, setTemplateId] = useState(params.get('template') ?? '')
  const [existingCustomerId, setExistingCustomerId] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [delivery, setDelivery] = useState<'pickup' | 'cargo'>('pickup')
  const [address, setAddress] = useState('')
  const [rush, setRush] = useState(params.get('rush') === '1')
  const [printerId, setPrinterId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!printerId && (printers ?? []).length) {
      const primary = printers!.find((p) => p.isPrimary) ?? printers![0]
      setPrinterId(primary.id)
    }
  }, [printers, printerId])

  useEffect(() => {
    const tpl = params.get('template')
    if (tpl) setTemplateId(tpl)
  }, [params])

  function pickCustomer(cid: string) {
    setExistingCustomerId(cid)
    if (!cid) return
    const c = (customers ?? []).find((x) => x.id === cid)
    if (c) {
      setCustomerName(c.name)
      setPhone(c.phone ?? '')
    }
  }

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
      let customerId: string | null = existingCustomerId || null
      if (!customerId && customerName.trim()) {
        customerId = id()
        await db.customers.add({
          id: customerId,
          workshopId: profile.workshopId,
          name: customerName.trim(),
          phone: phone || undefined,
          updatedAt: nowIso(),
        })
      } else if (customerId && phone) {
        await db.customers.update(customerId, {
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
        printerId: printerId || undefined,
      })
      navigate(`/isler/${job.id}`, { state: { flash: 'created' } })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <h2 className="text-xl font-bold text-moss break-words">{t('jobNew')}</h2>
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
        <label>{t('customersPick')}</label>
        <select
          value={existingCustomerId}
          onChange={(e) => pickCustomer(e.target.value)}
        >
          <option value="">{t('customersNewName')}</option>
          {(customers ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.phone ? ` · ${c.phone}` : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label>{t('jobCustomer')}</label>
        <input
          value={customerName}
          onChange={(e) => {
            setCustomerName(e.target.value)
            if (existingCustomerId) setExistingCustomerId('')
          }}
        />
      </div>
      <div className="field">
        <label>{t('jobPhone')}</label>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>

      <details className="card-panel p-3">
        <summary className="cursor-pointer font-semibold text-moss">
          {t('jobAdvanced')}
        </summary>
        <div className="mt-3 space-y-2">
          {(printers ?? []).length > 0 && (
            <div className="field">
              <label>{t('jobPrinter')}</label>
              <select value={printerId} onChange={(e) => setPrinterId(e.target.value)}>
                {(printers ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.isPrimary ? ` (${t('printersPrimary')})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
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
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={rush} onChange={(e) => setRush(e.target.checked)} />
            {t('jobExpress')}
          </label>
        </div>
      </details>

      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? t('jobCreating') : t('jobCreate')}
      </button>
    </form>
  )
}
