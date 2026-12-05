import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { useI18n } from '../i18n/I18nProvider'
import { EmptyState } from '../components/EmptyState'

export function MusterilerPage() {
  const { t } = useI18n()
  const { profile } = useProfile()

  const rows = useLiveQuery(async () => {
    if (!profile) return []
    const customers = await db.customers
      .where('workshopId')
      .equals(profile.workshopId)
      .toArray()
    const jobs = await db.jobs.where('workshopId').equals(profile.workshopId).toArray()
    return customers
      .map((c) => {
        const theirs = jobs.filter((j) => j.customerId === c.id)
        const open = theirs.filter(
          (j) =>
            j.status === 'queued' ||
            j.status === 'printing' ||
            j.status === 'done',
        ).length
        const unpaid = theirs.filter((j) => j.payment !== 'paid').length
        return { customer: c, open, unpaid }
      })
      .sort((a, b) => a.customer.name.localeCompare(b.customer.name))
  }, [profile?.workshopId])

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-moss">{t('customersTitle')}</h2>
      {(rows ?? []).length === 0 && (
        <EmptyState
          title={t('customersTitle')}
          body={t('emptyCustomersBody')}
          ctaTo="/isler/yeni"
          ctaLabel={t('emptyCustomersCta')}
        />
      )}
      <div className="space-y-2">
        {(rows ?? []).map(({ customer, open, unpaid }) => (
          <Link
            key={customer.id}
            to={`/musteriler/${customer.id}`}
            className="card-panel block p-4"
          >
            <div className="font-semibold break-words">{customer.name}</div>
            <div className="text-xs text-ink/60">
              {customer.phone || '—'} · {open} {t('customersOpenJobs')} · {unpaid}{' '}
              {t('customersUnpaid')}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
