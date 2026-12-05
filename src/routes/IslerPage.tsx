import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { formatTry } from '../lib/costing'
import type { JobStatus } from '../types'
import { useI18n } from '../i18n/I18nProvider'
import { EmptyState } from '../components/EmptyState'

const filters: Array<JobStatus | 'all'> = [
  'all',
  'queued',
  'printing',
  'done',
  'failed',
  'delivered',
]

export function IslerPage() {
  const { t } = useI18n()
  const { profile } = useProfile()
  const [filter, setFilter] = useState<JobStatus | 'all'>('all')
  const labels: Record<string, string> = {
    all: t('jobsFilterAll'),
    queued: t('jobsQueued'),
    printing: t('jobsPrinting'),
    done: t('jobsDone'),
    failed: t('jobsFailed'),
    delivered: t('jobsDelivered'),
  }
  const jobs = useLiveQuery(
    async () => {
      if (!profile) return []
      const all = await db.jobs.where('workshopId').equals(profile.workshopId).reverse().sortBy('updatedAt')
      return filter === 'all' ? all : all.filter((j) => j.status === filter)
    },
    [profile?.workshopId, filter],
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-moss">{t('jobsTitle')}</h2>
        <Link to="/isler/yeni" className="btn-primary !w-auto px-4 py-2 text-sm">
          {t('new')}
        </Link>
      </div>

      <div className="flex gap-1 overflow-x-auto pb-1">
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            className={`chip-filter shrink-0 ${filter === f ? 'is-active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {labels[f]}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {(jobs ?? []).length === 0 && (
          <EmptyState
            title={t('jobsEmpty')}
            body={t('emptyJobsBody')}
            ctaTo="/isler/yeni"
            ctaLabel={t('emptyJobsCta')}
          />
        )}
        {(jobs ?? []).map((j) => (
          <Link key={j.id} to={`/isler/${j.id}`} className="card-panel block break-words">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold break-words">{j.title}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <span className="chip">{labels[j.status]}</span>
                  <span className="chip">{j.payment}</span>
                </div>
              </div>
              <div className="text-sm font-bold text-moss">{formatTry(j.finalPrice)}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
