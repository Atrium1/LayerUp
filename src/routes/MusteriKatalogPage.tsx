import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile, useLiveCost } from '../hooks/useWorkshop'
import { calculateQuote, formatTry } from '../lib/costing'
import { id, nowIso } from '../lib/id'
import type { ProductTemplate } from '../types'

export function MusteriKatalogPage() {
  const { profile } = useProfile()
  const settings = useLiveCost(profile?.workshopId)
  const templates = useLiveQuery(
    async () =>
      profile
        ? db.templates
            .where('workshopId')
            .equals(profile.workshopId)
            .filter((t) => !t.archivedAt && t.isCatalogVisible)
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
      customerName: customerName.trim() || 'Müşteri',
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
        <h1 className="text-2xl font-bold text-moss">LayerUp</h1>
        <p className="card-panel p-4">Siparişin alındı. Onay sonrası üretime alınacak.</p>
        <button type="button" className="btn-primary" onClick={() => setDoneId(null)}>
          Kataloğa dön
        </button>
        <Link to="/" className="btn-secondary block text-center">
          Operatör paneli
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
          ← Katalog
        </button>
        <h1 className="text-2xl font-bold text-moss">{selected.name}</h1>
        <p className="text-lg font-semibold">{formatTry(unit)} / adet</p>
        <div className="field">
          <label>Adınız</label>
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
        </div>
        <div className="field">
          <label>Telefon</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="field">
          <label>Adet</label>
          <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Not</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </div>
        <p className="text-sm">Toplam: {formatTry(unit * qty)}</p>
        <button type="submit" className="btn-primary">
          Sipariş gönder
        </button>
      </form>
    )
  }

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-leaf">Müşteri</p>
        <h1 className="text-3xl font-bold text-moss">LayerUp</h1>
        <p className="text-sm text-ink/70">Katalogdan sipariş ver.</p>
      </div>
      {(templates ?? []).length === 0 && (
        <p className="card-panel p-4 text-sm">
          Katalog boş. Operatör panelinden ürünlerde “Müşteri kataloğunda göster” aç.
        </p>
      )}
      {(templates ?? []).map((t) => {
        const price =
          t.catalogPrice ??
          (settings
            ? calculateQuote({
                plates: t.plates,
                amsWastePct: t.amsWastePct,
                packagingCost: t.packagingCost,
                laborMinutes: t.laborMinutes,
                marginPct: t.marginOverride ?? settings.defaultMarginPct,
                settings,
              }).finalQuote
            : 0)
        return (
          <button
            key={t.id}
            type="button"
            className="card-panel w-full p-4 text-left"
            onClick={() => setSelected(t)}
          >
            <div className="font-semibold">{t.name}</div>
            <div className="text-sm text-moss">{formatTry(price)}</div>
          </button>
        )
      })}
      <Link to="/" className="block text-center text-sm text-ink/50">
        Operatör girişi
      </Link>
    </div>
  )
}
