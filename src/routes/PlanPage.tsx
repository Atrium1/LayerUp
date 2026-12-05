import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO } from 'date-fns'
import { Link } from 'react-router-dom'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { useI18n } from '../i18n/I18nProvider'
import { enUS, tr } from 'date-fns/locale'

export function PlanPage() {
  const { t, locale } = useI18n()
  const dateLocale = locale === 'tr' ? tr : enUS
  const { profile } = useProfile()
  const rows = useLiveQuery(async () => {
    if (!profile) return []
    const jobs = await db.jobs
      .where('workshopId')
      .equals(profile.workshopId)
      .filter((j) => j.status === 'queued' || j.status === 'printing')
      .toArray()
    const jobMap = new Map(jobs.map((j) => [j.id, j]))
    const printers = await db.printers.where('workshopId').equals(profile.workshopId).toArray()
    const printerMap = new Map(printers.map((p) => [p.id, p.name]))
    const plates = await db.jobPlates.toArray()
    return plates
      .filter((p) => jobMap.has(p.jobId) && p.scheduledDay)
      .sort((a, b) => (a.scheduledStart ?? '').localeCompare(b.scheduledStart ?? ''))
      .map((p) => {
        const job = jobMap.get(p.jobId)!
        return {
          plate: p,
          job,
          printerName: printerMap.get(job.machineId) ?? job.machineId,
        }
      })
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
      <h2 className="text-xl font-bold text-moss">{t('planTitle')}</h2>
      <p className="text-sm text-ink/60">{t('planHint')}</p>

      {[...byDay.entries()].length === 0 && (
        <p className="card-panel p-4 text-sm text-ink/60">{t('planEmpty')}</p>
      )}

      {[...byDay.entries()].map(([day, items]) => (
        <section key={day}>
          <h3 className="mb-2 font-semibold text-leaf">
            {format(parseISO(day), 'd MMMM yyyy, EEEE', { locale: dateLocale })}
          </h3>
          <div className="space-y-2">
            {items!.map(({ plate, job, printerName }) => (
              <Link key={plate.id} to={`/isler/${job.id}`} className="card-panel block p-3">
                <div className="font-semibold">
                  {plate.name} — {job.title}
                </div>
                <div className="text-xs text-ink/60">
                  {printerName} ·{' '}
                  {plate.scheduledStart &&
                    format(parseISO(plate.scheduledStart), 'HH:mm', { locale: dateLocale })}
                  {' – '}
                  {plate.scheduledEnd &&
                    format(parseISO(plate.scheduledEnd), 'HH:mm', { locale: dateLocale })}
                  {' · '}
                  {plate.hours}
                  {t('hoursShort')}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
