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
import { enUS, tr as trLocale } from 'date-fns/locale'
import { useI18n } from '../i18n/I18nProvider'
import { useTheme, type ThemeMode } from '../theme/ThemeProvider'
import type { Locale } from '../i18n/types'

export function AyarlarPage() {
  const { t, locale, setLocale } = useI18n()
  const { mode, setMode } = useTheme()
  const dateLocale = locale === 'tr' ? trLocale : enUS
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
      const time = `${String(hizalama.hour).padStart(2, '0')}:${String(hizalama.minute).padStart(2, '0')}`
      setHizMsg(t('reminderSet', { time }))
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
      setHizMsg(t('backupDone'))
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
      setHizMsg(t('importDone', { count: merged }))
    } catch (e) {
      setHizMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  if (!form) return <p>{t('loading')}</p>

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold text-moss">{t('settingsTitle')}</h2>

      <section className="card-panel space-y-3 p-4">
        <h3 className="font-semibold text-moss">{t('settingsAppearance')}</h3>
        <div className="field !mb-0">
          <label>{t('settingsLanguage')}</label>
          <select
            value={locale}
            onChange={(e) => setLocale(e.target.value as Locale)}
          >
            <option value="tr">{t('settingsLangTr')}</option>
            <option value="en">{t('settingsLangEn')}</option>
          </select>
        </div>
        <div className="field !mb-0">
          <label>{t('settingsTheme')}</label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as ThemeMode)}
          >
            <option value="system">{t('settingsThemeSystem')}</option>
            <option value="light">{t('settingsThemeLight')}</option>
            <option value="dark">{t('settingsThemeDark')}</option>
          </select>
        </div>
      </section>

      <section className="card-panel space-y-3 p-4">
        <div>
          <h3 className="font-semibold text-moss">{t('settingsEvening')}</h3>
          <p className="text-xs text-ink/60">{t('settingsEveningHint')}</p>
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={hizalama.enabled}
            onChange={(e) => patchHizalama({ enabled: e.target.checked })}
          />
          {t('settingsEveningEnabled')}
        </label>

        <div className="grid grid-cols-2 gap-2">
          <div className="field !mb-0">
            <label>{t('settingsHour')}</label>
            <input
              type="number"
              min={0}
              max={23}
              value={hizalama.hour}
              onChange={(e) => patchHizalama({ hour: Number(e.target.value) })}
            />
          </div>
          <div className="field !mb-0">
            <label>{t('settingsMinute')}</label>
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
          {t('settingsIncludePhotos')}
        </label>

        <button
          type="button"
          className="btn-secondary"
          disabled={busy}
          onClick={() => void saveHizalamaSchedule()}
        >
          {t('settingsSaveReminder')}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={() => void onExport()}
          >
            {t('settingsExportShare')}
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            {t('settingsImport')}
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
          {t('settingsLastBackup')}{' '}
          {hizalama.lastExportAt
            ? format(parseISO(hizalama.lastExportAt), 'd MMM yyyy HH:mm', {
                locale: dateLocale,
              })
            : t('settingsLastBackupNone')}
        </p>
        {hizMsg && <p className="chip">{hizMsg}</p>}
      </section>

      <section className="card-panel space-y-2 p-4">
        <h3 className="font-semibold">{t('settingsWorkshop')}</h3>
        <p className="text-sm">{workshop?.name}</p>
        <p className="text-xs text-ink/60">{t('settingsWorkshopHint')}</p>
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-leaf">
            {t('settingsLocalInvite')}
          </summary>
          <p className="mt-2 text-xs text-ink/60">
            <strong>{workshop?.inviteCode}</strong>
          </p>
          <div className="field mt-2">
            <label>Email</label>
            <input
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="friend@mail.com"
            />
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              const text = `LayerUp\n${workshop?.inviteCode}`
              void navigator.clipboard?.writeText(text)
              setSyncMsg(t('settingsCopy'))
            }}
          >
            {t('settingsCopy')}
          </button>
          <div className="field">
            <label>{t('settingsJoinCode')}</label>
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
                  'Operator',
                )
                await refresh()
                setSyncMsg(t('settingsJoin'))
              } catch (e) {
                setSyncMsg(e instanceof Error ? e.message : String(e))
              }
            }}
          >
            {t('settingsJoin')}
          </button>
        </details>
        {syncMsg && <p className="text-sm text-ink/70">{syncMsg}</p>}
      </section>

      <form className="card-panel space-y-2 p-4" onSubmit={save}>
        <h3 className="font-semibold">{t('settingsCostDefaults')}</h3>
        {(
          [
            ['electricityPrice', 'costElectricity'],
            ['a1Kw', 'costA1Kw'],
            ['hourlyOverhead', 'costOverhead'],
            ['defaultMarginPct', 'costMargin'],
            ['fixedMarkup', 'costFixed'],
            ['rushPct', 'costRush'],
            ['minPriceFloor', 'costMinFloor'],
            ['workHoursPerDay', 'costWorkHours'],
            ['plateChangeoverMin', 'costChangeover'],
            ['defaultAmsWastePct', 'costAms'],
            ['laborHourlyRate', 'costLabor'],
            ['failureBufferPct', 'costFailureBuffer'],
            ['maintenanceEveryHours', 'costMaintenanceEvery'],
            ['packingBufferDays', 'costPackingBuffer'],
          ] as const
        ).map(([key, labelKey]) => (
          <div className="field" key={key}>
            <label>{t(labelKey)}</label>
            <input
              type="number"
              step="any"
              value={form[key] as number}
              onChange={(e) => patch(key, Number(e.target.value) as never)}
            />
          </div>
        ))}
        <div className="field">
          <label>{t('costMinMode')}</label>
          <select
            value={form.minPriceMode}
            onChange={(e) => patch('minPriceMode', e.target.value as MinPriceMode)}
          >
            <option value="warn">{t('costWarn')}</option>
            <option value="block">{t('costBlock')}</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={form.continuousPrinting}
            onChange={(e) => patch('continuousPrinting', e.target.checked)}
          />
          {t('costContinuous')}
        </label>
        <button type="submit" className="btn-primary">
          {t('save')}
        </button>
      </form>

      <button
        type="button"
        className="text-sm font-semibold text-leaf"
        onClick={() => setShowAdvanced((v) => !v)}
      >
        {showAdvanced ? t('settingsHideAdvanced') : t('settingsAdvanced')}
      </button>

      {showAdvanced && (
        <>
          <section className="card-panel space-y-2 p-4 opacity-90">
            <h3 className="font-semibold">{t('settingsGcal')}</h3>
            <p className="text-xs text-ink/60">
              Client ID:{' '}
              {import.meta.env.VITE_GOOGLE_CLIENT_ID ? 'ok' : '—'} · {outbox ?? 0}
            </p>
            {gcalMsg && <p className="chip">{gcalMsg}</p>}
            <button
              type="button"
              className="btn-secondary"
              onClick={async () => {
                try {
                  await connectGoogleCalendar()
                  setGcalMsg(t('settingsConnect'))
                } catch (e) {
                  setGcalMsg(e instanceof Error ? e.message : String(e))
                }
              }}
            >
              {t('settingsConnect')}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setGoogleCalendarEnabled(false)
                setGcalMsg(t('settingsClose'))
              }}
            >
              {t('settingsClose')}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void flushCalendarOutbox()}
            >
              {t('settingsFlushOutbox')}
            </button>
            <p className="text-xs text-ink/50">
              {t('settingsStatus')}{' '}
              {isGoogleCalendarEnabled() ? t('settingsOn') : t('settingsOff')}
            </p>
          </section>

          <section className="card-panel space-y-2 p-4 opacity-90">
            <h3 className="font-semibold">{t('settingsSupabase')}</h3>
            <p className="text-xs text-ink/60">{t('settingsSupabaseHint')}</p>
            <button
              type="button"
              className="btn-secondary"
              onClick={async () => {
                await ensureNotificationPermission()
                if (!profile) return
                if (!isSupabaseConfigured()) {
                  setSyncMsg('no env')
                  return
                }
                const r = await syncWorkshop(profile.workshopId)
                setSyncMsg(r.ok ? 'ok' : 'skip')
              }}
            >
              {t('settingsSyncTry')}
            </button>
            {syncMsg && <p className="text-sm">{syncMsg}</p>}
          </section>
        </>
      )}
    </div>
  )
}
