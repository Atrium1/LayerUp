import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { createJobFromTemplate } from '../lib/jobs'
import { id, nowIso } from '../lib/id'

export function IsYeniPage() {
  const { profile } = useProfile()
  const [params] = useSearchParams()
  const navigate = useNavigate()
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

  const [templateId, setTemplateId] = useState(params.get('template') ?? '')
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [delivery, setDelivery] = useState<'pickup' | 'cargo'>('pickup')
  const [address, setAddress] = useState('')
  const [rush, setRush] = useState(params.get('rush') === '1')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const t = params.get('template')
    if (t) setTemplateId(t)
  }, [params])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    const template = templates?.find((t) => t.id === templateId)
    if (!template) {
      setError('Şablon seç')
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
      <h2 className="text-xl font-bold text-moss">Yeni iş</h2>
      {error && <p className="chip danger">{error}</p>}

      <div className="field">
        <label>Ürün şablonu</label>
        <select
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value)}
          required
        >
          <option value="">Seç…</option>
          {(templates ?? []).map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label>Müşteri adı</label>
        <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
      </div>
      <div className="field">
        <label>Telefon</label>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <div className="field">
        <label>Teslimat</label>
        <select
          value={delivery}
          onChange={(e) => setDelivery(e.target.value as 'pickup' | 'cargo')}
        >
          <option value="pickup">Elden</option>
          <option value="cargo">Kargo</option>
        </select>
      </div>
      {delivery === 'cargo' && (
        <div className="field">
          <label>Adres</label>
          <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} />
        </div>
      )}
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={rush} onChange={(e) => setRush(e.target.checked)} />
        Ekspres
      </label>

      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? 'Oluşturuluyor…' : 'İşi oluştur + planla'}
      </button>
    </form>
  )
}
