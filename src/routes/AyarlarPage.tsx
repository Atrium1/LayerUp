import { useEffect, useRef, useState } from 'react'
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
import { isSupabaseConfigured, syncWorkshop } from '../lib/sync/supabase'
import type { CostSettings, MinPriceMode } from '../types'
import { joinWorkshopByCode } from '../lib/workshop'
import { loadHizalamaPrefs, saveHizalamaPrefs } from '../lib/backup/prefs'
import type { HizalamaPrefs } from '../lib/backup/types'
import { exportAndShare } from '../lib/backup/native'
import { importBackup, parseBackupJson } from '../lib/backup/importBackup'
import {
  ensureNotificationPermission,
  scheduleEveningHizalama,
} from '../lib/backup/scheduleEvening'
import { format, parseISO } from 'date-fns'
import { tr } from 'date-fns/locale'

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
  const fileRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState<CostSettings | null>(null)
  const [hizalama, setHizalama] = useState<HizalamaPrefs>(() => loadHizalamaPrefs())
  const [hizMsg, setHizMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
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

  function patchHizalama(partial: Partial<HizalamaPrefs>) {
    const next = { ...hizalama, ...partial }
    setHizalama(next)
    saveHizalamaPrefs(next)
  }

  async function saveHizalamaSchedule() {
    setBusy(true)
    setHizMsg(null)
    try {
      await scheduleEveningHizalama(hizalama)
      setHizMsg(
        `Hatırlatma ayarlandı: her gün ${String(hizalama.hour).padStart(2, '0')}:${String(hizalama.minute).padStart(2, '0')}`,
      )
    } catch (e) {
      setHizMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function onExport() {
    setBusy(true)
    setHizMsg(null)
    try {
      await exportAndShare(hizalama.includePhotos)
      setHizalama(loadHizalamaPrefs())
      setHizMsg('Yedek hazırlandı / paylaşıldı')
    } catch (e) {
      setHizMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function onImportFile(file: File) {
    setBusy(true)
    setHizMsg(null)
    try {
      const text = await file.text()
      const backup = parseBackupJson(text)
      const { merged } = await importBackup(backup)
      setHizMsg(`İçe aktarım tamam · ~${merged} kayıt birleştirildi`)
    } catch (e) {
      setHizMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  if (!form) return <p>Yükleniyor…</p>

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold text-moss">Ayarlar</h2>

      <section className="card-panel space-y-3 p-4">
        <div>
          <h3 className="font-semibold text-moss">Akşam hizalama</h3>
          <p className="text-xs text-ink/60">
            Bulut sync yok. Akşam JSON yedek → WhatsApp/Drive ile paylaş → diğer telefonda içe
            aktar. Aynı kayıtta son yazan kazanır.
          </p>
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={hizalama.enabled}
            onChange={(e) => patchHizalama({ enabled: e.target.checked })}
          />
          Akşam hatırlatması açık
        </label>

        <div className="grid grid-cols-2 gap-2">
          <div className="field !mb-0">
            <label>Saat</label>
            <input
              type="number"
              min={0}
              max={23}
              value={hizalama.hour}
              onChange={(e) => patchHizalama({ hour: Number(e.target.value) })}
            />
          </div>
          <div className="field !mb-0">
            <label>Dakika</label>
            <input
              type="number"
              min={0}
              max={59}
              value={hizalama.minute}
              onChange={(e) => patchHizalama({ minute: Number(e.target.value) })}
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={hizalama.includePhotos}
            onChange={(e) => patchHizalama({ includePhotos: e.target.checked })}
          />
          Fotoğrafları dahil et (dosya büyür)
        </label>

        <button
          type="button"
          className="btn-secondary"
          disabled={busy}
          onClick={() => void saveHizalamaSchedule()}
        >
          Hatırlatmayı kaydet / izin iste
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={() => void onExport()}
          >
            Dışa aktar / Paylaş
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            İçe aktar
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onImportFile(f)
            e.target.value = ''
          }}
        />

        <p className="text-xs text-ink/50">
          Son yedek:{' '}
          {hizalama.lastExportAt
            ? format(parseISO(hizalama.lastExportAt), 'd MMM yyyy HH:mm', { locale: tr })
            : 'henüz yok'}
        </p>
        {hizMsg && <p className="chip">{hizMsg}</p>}
      </section>

      <section className="card-panel space-y-2 p-4">
        <h3 className="font-semibold">Atölye</h3>
        <p className="text-sm">
          {workshop?.name}
        </p>
        <p className="text-xs text-ink/60">
          İki telefon için asıl yol akşam hizalama dosyasıdır.
        </p>
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-leaf">Lokal davet kodu</summary>
          <p className="mt-2 text-xs text-ink/60">
            Kod: <strong>{workshop?.inviteCode}</strong> (aynı cihaz / nadir kullanım)
          </p>
          <div className="field mt-2">
            <label>E-posta notu</label>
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
              const text = `LayerUp\nKod: ${workshop?.inviteCode}`
              void navigator.clipboard?.writeText(text)
              setSyncMsg('Kopyalandı')
            }}
          >
            Kopyala
          </button>
          <div className="field">
            <label>Koda katıl</label>
            <input value={joinCode} onChange={(e) => setJoinCode(e.target.value)} />
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={async () => {
              try {
                await joinWorkshopByCode(
                  joinCode,
                  inviteEmail || 'operator@local',
                  'Operatör',
                )
                await refresh()
                setSyncMsg('Katıldın')
              } catch (e) {
                setSyncMsg(e instanceof Error ? e.message : String(e))
              }
            }}
          >
            Katıl
          </button>
        </details>
        {syncMsg && <p className="text-sm text-ink/70">{syncMsg}</p>}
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

      <button
        type="button"
        className="text-sm font-semibold text-leaf"
        onClick={() => setShowAdvanced((v) => !v)}
      >
        {showAdvanced ? 'Gelişmiş ayarları gizle' : 'Gelişmiş / isteğe bağlı (bulut)'}
      </button>

      {showAdvanced && (
        <>
          <section className="card-panel space-y-2 p-4 opacity-90">
            <h3 className="font-semibold">Google Takvim (isteğe bağlı)</h3>
            <p className="text-xs text-ink/60">
              Client ID: {import.meta.env.VITE_GOOGLE_CLIENT_ID ? 'tanımlı' : 'yok'} · bekleyen{' '}
              {outbox ?? 0}
            </p>
            {gcalMsg && <p className="chip">{gcalMsg}</p>}
            <button
              type="button"
              className="btn-secondary"
              onClick={async () => {
                try {
                  await connectGoogleCalendar()
                  setGcalMsg('Bağlandı')
                } catch (e) {
                  setGcalMsg(e instanceof Error ? e.message : String(e))
                }
              }}
            >
              Bağla
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setGoogleCalendarEnabled(false)
                setGcalMsg('Kapalı')
              }}
            >
              Kapat
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void flushCalendarOutbox()}
            >
              Outbox gönder
            </button>
            <p className="text-xs text-ink/50">
              Durum: {isGoogleCalendarEnabled() ? 'açık' : 'kapalı'}
            </p>
          </section>

          <section className="card-panel space-y-2 p-4 opacity-90">
            <h3 className="font-semibold">Supabase (isteğe bağlı)</h3>
            <p className="text-xs text-ink/60">
              Ana senkron yolu değil. Env yoksa lokal çalışır.
            </p>
            <button
              type="button"
              className="btn-secondary"
              onClick={async () => {
                await ensureNotificationPermission()
                if (!profile) return
                if (!isSupabaseConfigured()) {
                  setSyncMsg('Supabase env yok')
                  return
                }
                const r = await syncWorkshop(profile.workshopId)
                setSyncMsg(r.ok ? 'Sync tamam' : 'Atlandı')
              }}
            >
              Sync dene
            </button>
            {syncMsg && <p className="text-sm">{syncMsg}</p>}
          </section>
        </>
      )}
    </div>
  )
}
