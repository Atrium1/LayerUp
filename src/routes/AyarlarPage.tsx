import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile, useLiveCost, useWorkshopMeta } from '../hooks/useWorkshop'
import { nowIso } from '../lib/id'
import {
  connectGoogleCalendar,
  flushCalendarOutbox,
  isGoogleCalendarEnabled,
  setGoogleCalendarEnabled,
} from '../lib/calendarOutbox'
import { requestNotificationPermission } from '../lib/notifications'
import { isSupabaseConfigured, syncWorkshop } from '../lib/sync/supabase'
import type { CostSettings, MinPriceMode } from '../types'
import { joinWorkshopByCode } from '../lib/workshop'

export function AyarlarPage() {
  const { profile, refresh } = useProfile()
  const settings = useLiveCost(profile?.workshopId)
  const workshop = useWorkshopMeta(profile?.workshopId)
  const outbox = useLiveQuery(
    async () =>
      profile
        ? db.calendarOutbox.where('workshopId').equals(profile.workshopId).count()
        : 0,
    [profile?.workshopId],
  )

  const [form, setForm] = useState<CostSettings | null>(null)
  const [gcalMsg, setGcalMsg] = useState<string | null>(null)
  const [inviteEmail, setInviteEmail] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [syncMsg, setSyncMsg] = useState<string | null>(null)

  useEffect(() => {
    if (settings) setForm(settings)
  }, [settings])

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!form) return
    await db.costSettings.put({ ...form, updatedAt: nowIso() })
  }

  function patch<K extends keyof CostSettings>(key: K, value: CostSettings[K]) {
    if (!form) return
    setForm({ ...form, [key]: value })
  }

  if (!form) return <p>Yükleniyor…</p>

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold text-moss">Ayarlar</h2>

      <section className="card-panel space-y-2 p-4">
        <h3 className="font-semibold">Atölye</h3>
        <p className="text-sm">
          {workshop?.name} · davet kodu: <strong>{workshop?.inviteCode}</strong>
        </p>
        <p className="text-xs text-ink/60">
          Arkadaşın aynı cihazda / sync ile bu kodu kullanabilir. Supabase açıksa online
          paylaşım için env gerekir.
        </p>
        <div className="field">
          <label>Davet notu (e-posta)</label>
          <input
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="arkadas@mail.com"
          />
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            const text = `LayerUp atölye daveti\nKod: ${workshop?.inviteCode}\nEmail: ${inviteEmail}`
            void navigator.clipboard?.writeText(text)
            setSyncMsg('Davet metni panoya kopyalandı')
          }}
        >
          Davet metnini kopyala
        </button>
        <div className="field">
          <label>Koda katıl (lokal)</label>
          <input value={joinCode} onChange={(e) => setJoinCode(e.target.value)} />
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={async () => {
            try {
              await joinWorkshopByCode(joinCode, inviteEmail || 'operator@local', 'Operatör')
              await refresh()
              setSyncMsg('Atölyeye katıldın')
            } catch (e) {
              setSyncMsg(e instanceof Error ? e.message : String(e))
            }
          }}
        >
          Katıl
        </button>
      </section>

      <form className="card-panel space-y-2 p-4" onSubmit={save}>
        <h3 className="font-semibold">Maliyet varsayılanları (A1)</h3>
        {(
          [
            ['electricityPrice', 'Elektrik ₺/kWh'],
            ['a1Kw', 'A1 ortalama kW'],
            ['hourlyOverhead', 'Saatlik amortisman/bakım ₺'],
            ['defaultMarginPct', 'Kâr oranı (0.35)'],
            ['fixedMarkup', 'Sabit ek ₺'],
            ['rushPct', 'Ekspres oranı'],
            ['minPriceFloor', 'Min. fiyat ₺'],
            ['workHoursPerDay', 'Günlük baskı saati'],
            ['plateChangeoverMin', 'Plate arası dk'],
            ['defaultAmsWastePct', 'AMS fire'],
            ['laborHourlyRate', 'İşçilik ₺/saat'],
            ['failureBufferPct', 'Fire tamponu'],
            ['maintenanceEveryHours', 'Bakım her X saat'],
            ['packingBufferDays', 'Teslim tampon gün'],
          ] as const
        ).map(([key, label]) => (
          <div className="field" key={key}>
            <label>{label}</label>
            <input
              type="number"
              step="any"
              value={form[key] as number}
              onChange={(e) => patch(key, Number(e.target.value) as never)}
            />
          </div>
        ))}
        <div className="field">
          <label>Min fiyat modu</label>
          <select
            value={form.minPriceMode}
            onChange={(e) => patch('minPriceMode', e.target.value as MinPriceMode)}
          >
            <option value="warn">Uyarı</option>
            <option value="block">Engelle</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={form.continuousPrinting}
            onChange={(e) => patch('continuousPrinting', e.target.checked)}
          />
          Sürekli baskı (gece dahil)
        </label>
        <button type="submit" className="btn-primary">
          Kaydet
        </button>
      </form>

      <section className="card-panel space-y-2 p-4">
        <h3 className="font-semibold">Google Takvim</h3>
        <p className="text-xs text-ink/60">
          İşler outbox’a yazılır; bağlanınca senkronlanır. Client ID:{' '}
          {import.meta.env.VITE_GOOGLE_CLIENT_ID ? 'tanımlı' : 'yok'}
        </p>
        <p className="text-sm">Bekleyen: {outbox ?? 0} · durum: {isGoogleCalendarEnabled() ? 'açık' : 'kapalı'}</p>
        {gcalMsg && <p className="chip">{gcalMsg}</p>}
        <button
          type="button"
          className="btn-primary"
          onClick={async () => {
            try {
              await connectGoogleCalendar()
              setGcalMsg('Google Takvim bağlandı')
            } catch (e) {
              setGcalMsg(e instanceof Error ? e.message : String(e))
            }
          }}
        >
          Google Takvim bağla
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setGoogleCalendarEnabled(false)
            setGcalMsg('Takvim senkronu kapatıldı')
          }}
        >
          Kapat
        </button>
        <button type="button" className="btn-secondary" onClick={() => void flushCalendarOutbox()}>
          Outbox’ı şimdi gönder
        </button>
      </section>

      <section className="card-panel space-y-2 p-4">
        <h3 className="font-semibold">Bildirim & sync</h3>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => void requestNotificationPermission()}
        >
          Bildirim izni iste
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={async () => {
            if (!profile) return
            if (!isSupabaseConfigured()) {
              setSyncMsg('Supabase env yok — lokal çalışıyor')
              return
            }
            const r = await syncWorkshop(profile.workshopId)
            setSyncMsg(r.ok ? 'Sync tamam' : 'Sync atlandı (offline/config)')
          }}
        >
          Supabase sync
        </button>
        {syncMsg && <p className="text-sm text-ink/70">{syncMsg}</p>}
      </section>
    </div>
  )
}
