import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, isToday, parseISO } from 'date-fns'
import { tr } from 'date-fns/locale'
import { db } from '../lib/db/dexie'
import { useMachine, useProfile } from '../hooks/useWorkshop'
import { lowStockSpools } from '../lib/stock'
import { markReminderRead } from '../lib/notifications'
import { HizalamaBanner } from '../components/HizalamaBanner'

export function HomePage() {
  const { profile } = useProfile()
  const workshopId = profile?.workshopId
  const machine = useMachine(workshopId)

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
    machine?.status === 'printing'
      ? 'Basıyor'
      : machine?.status === 'maintenance'
        ? 'Bakımda'
        : 'Boş'

  return (
    <div className="space-y-4">
      <HizalamaBanner />
      <section className="card-panel p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-leaf">Makine</p>
        <div className="mt-1 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-moss">A1 Combo</h2>
          <span className={`chip ${machine?.status === 'printing' ? 'warn' : ''}`}>
            {statusLabel}
          </span>
        </div>
        {activeJob ? (
          <p className="mt-2 text-sm text-ink/80">
            Şu an: <Link className="font-semibold text-leaf underline" to={`/isler/${activeJob.id}`}>{activeJob.title}</Link>
          </p>
        ) : (
          <p className="mt-2 text-sm text-ink/60">Sırada aktif baskı yok.</p>
        )}
        <p className="mt-1 text-xs text-ink/50">
          Toplam baskı: {(machine?.cumulativePrintHours ?? 0).toFixed(1)} saat
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Link to="/teklif" className="btn-primary text-center">
          Yeni teklif
        </Link>
        <Link to="/isler/yeni" className="btn-secondary text-center">
          Yeni iş
        </Link>
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-semibold text-moss">Bugün</h3>
          <Link to="/plan" className="text-sm font-medium text-leaf">
            Plan →
          </Link>
        </div>
        <div className="space-y-2">
          {(todayPlates ?? []).length === 0 && (
            <p className="card-panel p-3 text-sm text-ink/60">Bugün planlı plate yok.</p>
          )}
          {(todayPlates ?? []).map((p) => (
            <Link
              key={p.id}
              to={`/isler/${p.jobId}`}
              className="card-panel block p-3"
            >
              <div className="font-semibold">{p.name}</div>
              <div className="text-xs text-ink/60">
                {p.hours}s ·{' '}
                {p.scheduledStart
                  ? format(parseISO(p.scheduledStart), 'HH:mm', { locale: tr })
                  : '—'}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {(low ?? []).length > 0 && (
        <section className="card-panel p-4">
          <h3 className="font-semibold text-clay">Düşük stok</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {(low ?? []).map((s) => (
              <li key={s.id}>
                {s.material} {s.color} — {s.remainingGrams.toFixed(0)} g
              </li>
            ))}
          </ul>
          <Link to="/stok" className="mt-2 inline-block text-sm font-semibold text-leaf">
            Stoka git →
          </Link>
        </section>
      )}

      {(reminders ?? []).length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold text-moss">Hatırlatmalar</h3>
          <div className="space-y-2">
            {(reminders ?? []).slice(0, 5).map((r) => (
              <button
                key={r.id}
                type="button"
                className="card-panel w-full p-3 text-left"
                onClick={() => void markReminderRead(r.id)}
              >
                <div className="font-semibold">{r.title}</div>
                <div className="text-sm text-ink/70">{r.body}</div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
