import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, isToday, parseISO } from 'date-fns'
import { enUS, tr } from 'date-fns/locale'
import { db } from '../lib/db/dexie'
import { useMachine, useProfile } from '../hooks/useWorkshop'
import { lowStockSpools } from '../lib/stock'
import { lowStockConsumables } from '../lib/consumables'
import { markReminderRead } from '../lib/notifications'
import { HizalamaBanner } from '../components/HizalamaBanner'
import { useI18n } from '../i18n/I18nProvider'
import { useBambuLive } from '../hooks/useBambuLive'

export function HomePage() {
  const { t, locale } = useI18n()
  const dateLocale = locale === 'tr' ? tr : enUS
  const { profile } = useProfile()
  const workshopId = profile?.workshopId
  const machine = useMachine(workshopId)
  const { snap, phase, live, refresh } = useBambuLive(true, workshopId)

  const printers = useLiveQuery(
    async () =>
      workshopId
        ? db.printers
            .where('workshopId')
            .equals(workshopId)
            .filter((p) => !p.archivedAt)
            .toArray()
        : [],
    [workshopId],
  )
  const primaryPrinter =
    (printers ?? []).find((p) => p.isPrimary) ?? (printers ?? [])[0]

  const activeJob = useLiveQuery(
    async () => (machine?.activeJobId ? db.jobs.get(machine.activeJobId) : undefined),
    [machine?.activeJobId],
  )

  const todayPlates = useLiveQuery(async () => {
    if (!workshopId) return []
    const plates = await db.jobPlates.toArray()
    return plates.filter(
      (p) => p.scheduledDay && isToday(parseISO(p.scheduledDay)) && p.status !== 'done',
    )
  }, [workshopId])

  const low = useLiveQuery(
    async () => (workshopId ? lowStockSpools(workshopId) : []),
    [workshopId],
  )

  const lowCons = useLiveQuery(
    async () => (workshopId ? lowStockConsumables(workshopId) : []),
    [workshopId],
  )

  const reminders = useLiveQuery(
    async () =>
      workshopId
        ? db.reminders
            .where('workshopId')
            .equals(workshopId)
            .filter((r) => !r.read)
            .reverse()
            .sortBy('createdAt')
        : [],
    [workshopId],
  )

  const statusLabel =
    phase === 'connecting'
      ? t('bambuConnecting')
      : phase === 'incomplete'
        ? t('bambuIncomplete')
        : phase === 'offline'
          ? t('bambuOffline')
          : phase === 'live'
            ? snap.status === 'printing'
              ? t('homePrinting')
              : snap.status === 'idle'
                ? t('homeIdle')
                : t('bambuLive')
            : machine?.status === 'printing'
              ? t('homePrinting')
              : machine?.status === 'maintenance'
                ? t('homeMaintenance')
                : t('homeIdle')

  const chipWarn = phase === 'live' && snap.status === 'printing'
  const chipOffline = phase === 'offline' || phase === 'incomplete'

  return (
    <div className="space-y-4">
      <HizalamaBanner />
      <section className="card-panel !p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-leaf">
            {t('homeMachine')}
          </p>
          <span className="text-[10px] font-semibold uppercase text-ink/45">
            {live ? t('bambuLive') : t('bambuManual')}
          </span>
        </div>
        <div className="mt-2 flex items-start justify-between gap-2">
          <h2 className="text-3xl font-bold leading-tight text-moss break-words">
            {primaryPrinter?.name ?? 'A1 Combo'}
          </h2>
          <span
            className={`chip shrink-0 ${chipWarn ? 'warn' : ''} ${chipOffline ? 'danger' : ''}`}
          >
            {statusLabel}
          </span>
        </div>

        {phase === 'connecting' && (
          <p className="mt-3 text-sm text-ink/60">{t('bambuConnecting')}</p>
        )}

        {phase === 'live' && snap.status === 'printing' && (
          <div className="mt-3 space-y-1 text-sm text-ink/80">
            {snap.printName && <p className="font-semibold break-words">{snap.printName}</p>}
            {snap.progressPct != null && (
              <p>
                {t('bambuProgress')}: {snap.progressPct.toFixed(0)}%
              </p>
            )}
            {snap.remainingMinutes != null && (
              <p>
                {t('bambuRemaining')}: {snap.remainingMinutes} {t('bambuMinutes')}
              </p>
            )}
          </div>
        )}

        {(phase === 'offline' || phase === 'incomplete') && (
          <p className="mt-3 text-sm text-clay break-words">
            {phase === 'incomplete' ? t('bambuIncomplete') : t('bambuOffline')}
            {snap.lastSeenAt
              ? ` · ${t('bambuStale')} ${format(parseISO(snap.lastSeenAt), 'HH:mm', { locale: dateLocale })}`
              : ''}
            {snap.lastError ? ` · ${snap.lastError}` : ''}
          </p>
        )}

        {live && (
          <button
            type="button"
            className="btn-secondary mt-3 !py-2 text-sm"
            onClick={() => void refresh()}
            aria-label={t('bambuRefresh')}
          >
            {t('bambuRefresh')}
          </button>
        )}

        {!live &&
          (activeJob ? (
            <p className="mt-3 text-sm text-ink/80">
              {t('homeNow')}{' '}
              <Link
                className="font-semibold text-leaf underline"
                to={`/isler/${activeJob.id}`}
              >
                {activeJob.title}
              </Link>
            </p>
          ) : (
            <p className="mt-3 text-sm text-ink/60">{t('homeNoActive')}</p>
          ))}

        {!live && (
          <p className="mt-1 text-xs text-ink/50">
            {t('homeTotalPrint')} {(machine?.cumulativePrintHours ?? 0).toFixed(1)}{' '}
            {t('homeHours')}
          </p>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Link to="/teklif" className="btn-primary text-center">
          {t('homeNewQuote')}
        </Link>
        <Link to="/isler/yeni" className="btn-secondary text-center">
          {t('homeNewJob')}
        </Link>
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-semibold text-moss">{t('homeToday')}</h3>
          <Link to="/plan" className="text-sm font-medium text-leaf">
            {t('homePlan')}
          </Link>
        </div>
        <div className="space-y-2">
          {(todayPlates ?? []).length === 0 && (
            <p className="card-panel card-tight text-sm text-ink/60">{t('homeNoPlatesToday')}</p>
          )}
          {(todayPlates ?? []).map((p) => (
            <Link key={p.id} to={`/isler/${p.jobId}`} className="card-panel card-tight block">
              <div className="font-semibold text-sm break-words">{p.name}</div>
              <div className="text-xs text-ink/60">
                {p.hours}
                {t('hoursShort')} ·{' '}
                {p.scheduledStart
                  ? format(parseISO(p.scheduledStart), 'HH:mm', { locale: dateLocale })
                  : '—'}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {(low ?? []).length > 0 && (
        <section className="card-panel card-tight">
          <h3 className="text-sm font-semibold text-clay">{t('homeLowStock')}</h3>
          <ul className="mt-1 space-y-0.5 text-xs text-ink/70">
            {(low ?? []).map((s) => (
              <li key={s.id}>
                {s.material} {s.color} — {s.remainingGrams.toFixed(0)}
                {t('gramsShort')}
              </li>
            ))}
          </ul>
          <Link to="/stok" className="mt-1 inline-block text-xs font-semibold text-leaf">
            {t('homeGoStock')}
          </Link>
        </section>
      )}

      {(lowCons ?? []).length > 0 && (
        <section className="card-panel card-tight">
          <h3 className="text-sm font-semibold text-clay">{t('homeLowConsumables')}</h3>
          <ul className="mt-1 space-y-0.5 text-xs text-ink/70">
            {(lowCons ?? []).map((c) => (
              <li key={c.id}>
                {c.name} — {c.qty} pcs
              </li>
            ))}
          </ul>
        </section>
      )}

      {(reminders ?? []).length > 0 && (
        <section>
          <h3 className="mb-1 text-sm font-semibold text-moss">{t('homeReminders')}</h3>
          <div className="space-y-1.5">
            {(reminders ?? []).slice(0, 5).map((r) => (
              <button
                key={r.id}
                type="button"
                className="card-panel card-tight w-full text-left"
                onClick={() => void markReminderRead(r.id)}
              >
                <div className="text-sm font-semibold break-words">{r.title}</div>
                <div className="text-xs text-ink/60 break-words">{r.body}</div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
