import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO } from 'date-fns'
import { tr } from 'date-fns/locale'
import { Link } from 'react-router-dom'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'

export function PlanPage() {
  const { profile } = useProfile()
  const rows = useLiveQuery(async () => {
    if (!profile) return []
    const jobs = await db.jobs
      .where('workshopId')
      .equals(profile.workshopId)
      .filter((j) => j.status === 'queued' || j.status === 'printing')
      .toArray()
    const jobMap = new Map(jobs.map((j) => [j.id, j]))
    const plates = await db.jobPlates.toArray()
    return plates
      .filter((p) => jobMap.has(p.jobId) && p.scheduledDay)
      .sort((a, b) => (a.scheduledStart ?? '').localeCompare(b.scheduledStart ?? ''))
      .map((p) => ({ plate: p, job: jobMap.get(p.jobId)! }))
  }, [profile?.workshopId])

  const byDay = new Map<string, typeof rows>()
  for (const row of rows ?? []) {
    const day = row.plate.scheduledDay!
    const list = byDay.get(day) ?? []
    list.push(row)
    byDay.set(day, list)
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-moss">Gün gün plan</h2>
      <p className="text-sm text-ink/60">Tek yazıcı — plate sırası otomatik dağıtıldı.</p>

      {[...byDay.entries()].length === 0 && (
        <p className="card-panel p-4 text-sm text-ink/60">Planlı iş yok.</p>
      )}

      {[...byDay.entries()].map(([day, items]) => (
        <section key={day}>
          <h3 className="mb-2 font-semibold text-leaf">
            {format(parseISO(day), 'd MMMM yyyy, EEEE', { locale: tr })}
          </h3>
          <div className="space-y-2">
            {items!.map(({ plate, job }) => (
              <Link key={plate.id} to={`/isler/${job.id}`} className="card-panel block p-3">
                <div className="font-semibold">
                  {plate.name} — {job.title}
                </div>
                <div className="text-xs text-ink/60">
                  {plate.scheduledStart &&
                    format(parseISO(plate.scheduledStart), 'HH:mm', { locale: tr })}
                  {' – '}
                  {plate.scheduledEnd &&
                    format(parseISO(plate.scheduledEnd), 'HH:mm', { locale: tr })}
                  {' · '}
                  {plate.hours}s
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
