import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format, parseISO } from 'date-fns'
import { Link } from 'react-router-dom'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { useI18n } from '../i18n/I18nProvider'
import { enUS, tr } from 'date-fns/locale'
import { EmptyState } from '../components/EmptyState'
import { rescheduleJob, type RescheduleMode } from '../lib/planReschedule'
import { listPrinters } from '../lib/printers'

export function PlanPage() {
  const { t, locale } = useI18n()
  const dateLocale = locale === 'tr' ? tr : enUS
  const { profile } = useProfile()
  const [printerFilter, setPrinterFilter] = useState<string>('all')
  const [msg, setMsg] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const printers = useLiveQuery(
    async () => (profile ? listPrinters(profile.workshopId) : []),
    [profile?.workshopId],
  )

  const rows = useLiveQuery(async () => {
    if (!profile) return []
    const jobs = await db.jobs
      .where('workshopId')
      .equals(profile.workshopId)
      .filter((j) => j.status === 'queued' || j.status === 'printing')
      .toArray()
    const jobMap = new Map(jobs.map((j) => [j.id, j]))
    const printerList = await db.printers.where('workshopId').equals(profile.workshopId).toArray()
    const printerMap = new Map(printerList.map((p) => [p.id, p.name]))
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

  const filtered = useMemo(() => {
    const list = rows ?? []
    if (printerFilter === 'all') return list
    return list.filter((r) => r.job.machineId === printerFilter)
  }, [rows, printerFilter])

  const byDay = new Map<string, typeof filtered>()
  for (const row of filtered) {
    const day = row.plate.scheduledDay!
    const list = byDay.get(day) ?? []
    list.push(row)
    byDay.set(day, list)
  }

  async function onReschedule(jobId: string, mode: RescheduleMode) {
    setBusyId(jobId)
    setMsg(null)
    try {
      const result = await rescheduleJob(jobId, mode)
      if (result.conflict && !result.applied) {
        const ok = window.confirm(t('planConflict'))
        if (!ok) return
        await rescheduleJob(jobId, mode, { force: true })
      }
      setMsg(t('planRescheduled'))
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-moss break-words">{t('planTitle')}</h2>
      <p className="text-sm text-ink/60">{t('planHint')}</p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={`chip-filter ${printerFilter === 'all' ? 'is-active' : ''}`}
          onClick={() => setPrinterFilter('all')}
        >
          {t('planFilterAll')}
        </button>
        {(printers ?? []).map((p) => (
          <button
            key={p.id}
            type="button"
            className={`chip-filter ${printerFilter === p.id ? 'is-active' : ''}`}
            onClick={() => setPrinterFilter(p.id)}
          >
            {p.name}
          </button>
        ))}
      </div>

      {msg && <p className="chip">{msg}</p>}

      {[...byDay.entries()].length === 0 && (
        <EmptyState
          title={t('planTitle')}
          body={t('emptyPlanBody')}
          ctaTo="/isler/yeni"
          ctaLabel={t('emptyPlanCta')}
        />
      )}

      {[...byDay.entries()].map(([day, items]) => (
        <section key={day}>
          <h3 className="mb-2 font-semibold text-leaf">
            {format(parseISO(day), 'd MMMM yyyy, EEEE', { locale: dateLocale })}
          </h3>
          <div className="space-y-2">
            {items!.map(({ plate, job, printerName }, idx) => {
              const showActions =
                items!.findIndex((row) => row.job.id === job.id) === idx
              return (
                <div key={plate.id} className="card-panel space-y-2 p-3">
                  <Link to={`/isler/${job.id}`} className="block">
                    <div className="font-semibold break-words">
                      {plate.name} — {job.title}
                    </div>
                    <div className="text-xs text-ink/60">
                      {printerName} ·{' '}
                      {plate.scheduledStart &&
                        format(parseISO(plate.scheduledStart), 'HH:mm', {
                          locale: dateLocale,
                        })}
                      {' – '}
                      {plate.scheduledEnd &&
                        format(parseISO(plate.scheduledEnd), 'HH:mm', {
                          locale: dateLocale,
                        })}
                      {' · '}
                      {plate.hours}
                      {t('hoursShort')}
                    </div>
                  </Link>
                  {showActions && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        className="btn-secondary !py-2 text-sm"
                        disabled={busyId === job.id}
                        onClick={() => void onReschedule(job.id, 'after_queue')}
                      >
                        {t('planAfterQueue')}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary !py-2 text-sm"
                        disabled={busyId === job.id}
                        onClick={() => void onReschedule(job.id, 'today_morning')}
                      >
                        {t('planTodayMorning')}
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
