import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useI18n } from '../i18n/I18nProvider'
import { reorderJob } from '../lib/jobs'
import { formatTry } from '../lib/costing'
import { useState } from 'react'

function waLink(phone: string) {
  const digits = phone.replace(/\D/g, '')
  return `https://wa.me/${digits}`
}

export function MusteriDetailPage() {
  const { t } = useI18n()
  const { id } = useParams()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const customer = useLiveQuery(
    async () => (id ? db.customers.get(id) : undefined),
    [id],
  )
  const jobs = useLiveQuery(
    async () =>
      id
        ? (await db.jobs.where('customerId').equals(id).toArray()).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          )
        : [],
    [id],
  )

  if (!customer) {
    return <p className="text-sm text-ink/60">{t('loading')}</p>
  }

  const paid = (jobs ?? [])
    .filter((j) => j.payment === 'paid')
    .reduce((s, j) => s + j.finalPrice, 0)
  const unpaid = (jobs ?? [])
    .filter((j) => j.payment !== 'paid')
    .reduce((s, j) => s + j.finalPrice, 0)
  const lastJob = (jobs ?? [])[0]

  async function onReorder() {
    if (!lastJob) return
    setBusy(true)
    setError(null)
    try {
      const { job } = await reorderJob(lastJob.id)
      navigate(`/isler/${job.id}`, { state: { flash: 'created' } })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-moss break-words">{customer.name}</h2>
          <p className="text-sm text-ink/60">{customer.phone || '—'}</p>
        </div>
        <Link to="/musteriler" className="text-sm text-leaf">
          {t('list')}
        </Link>
      </div>

      {error && <p className="chip danger">{error}</p>}

      <section className="card-panel space-y-1 p-4">
        <p className="text-sm">
          {t('jobPaid')}: <strong>{formatTry(paid)}</strong>
        </p>
        <p className="text-sm">
          {t('jobUnpaid')}: <strong>{formatTry(unpaid)}</strong>
        </p>
      </section>

      <div className="grid grid-cols-1 gap-2">
        {customer.phone && (
          <a
            className="btn-primary text-center"
            href={waLink(customer.phone)}
            target="_blank"
            rel="noreferrer"
          >
            {t('customersWhatsApp')}
          </a>
        )}
        {lastJob && (
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={() => void onReorder()}
          >
            {t('customersReorder')}
          </button>
        )}
      </div>

      <section>
        <h3 className="mb-2 font-semibold text-moss">{t('customersJobs')}</h3>
        <div className="space-y-2">
          {(jobs ?? []).length === 0 && (
            <p className="card-panel p-3 text-sm text-ink/60">{t('reportsNoData')}</p>
          )}
          {(jobs ?? []).map((j) => (
            <Link key={j.id} to={`/isler/${j.id}`} className="card-panel block p-3">
              <div className="font-semibold break-words">{j.title}</div>
              <div className="text-xs text-ink/60">
                {j.status} · {j.payment} · {formatTry(j.finalPrice)}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
