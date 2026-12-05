import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db } from '../lib/db/dexie'
import { useProfile } from '../hooks/useWorkshop'
import { createJobFromTemplate } from '../lib/jobs'
import { id, nowIso } from '../lib/id'
import { useI18n } from '../i18n/I18nProvider'
import { EmptyState } from '../components/EmptyState'

export function SiparislerPage() {
  const { t } = useI18n()
  const { profile } = useProfile()
  const orders = useLiveQuery(
    async () =>
      profile
        ? db.customerOrders
            .where('workshopId')
            .equals(profile.workshopId)
            .reverse()
            .sortBy('createdAt')
        : [],
    [profile?.workshopId],
  )

  async function approve(orderId: string) {
    if (!profile) return
    const order = await db.customerOrders.get(orderId)
    if (!order) return
    const template = await db.templates.get(order.templateId)
    if (!template) return

    let customerId: string | null = null
    customerId = id()
    await db.customers.add({
      id: customerId,
      workshopId: profile.workshopId,
      name: order.customerName,
      phone: order.customerPhone,
      updatedAt: nowIso(),
    })

    // One job per quantity unit for scheduling clarity
    let lastJobId = ''
    for (let i = 0; i < order.quantity; i++) {
      const { job } = await createJobFromTemplate({
        workshopId: profile.workshopId,
        template,
        customerId,
        customerName: order.customerName,
        notes: order.notes,
        customerOrderId: order.id,
      })
      lastJobId = job.id
    }
    await db.customerOrders.update(orderId, {
      status: 'approved',
      updatedAt: nowIso(),
    })
    return lastJobId
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-moss">{t('ordersTitle')}</h2>
      <div className="space-y-2">
        {(orders ?? []).length === 0 && (
          <EmptyState
            title={t('ordersTitle')}
            body={t('emptyOrdersBody')}
            ctaTo="/m"
            ctaLabel={t('emptyOrdersCta')}
          />
        )}
        {(orders ?? []).map((o) => (
          <div key={o.id} className="card-panel space-y-2 p-4">
            <div className="font-semibold">
              {o.customerName} · x{o.quantity}
            </div>
            <div className="text-xs text-ink/60">
              {o.status} {o.customerPhone ? `· ${o.customerPhone}` : ''}
            </div>
            {o.notes && <p className="text-sm">{o.notes}</p>}
            {o.status === 'pending' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="btn-primary !py-2 text-sm"
                  onClick={() => void approve(o.id)}
                >
                  {t('ordersApprove')}
                </button>
                <button
                  type="button"
                  className="btn-secondary !py-2 text-sm"
                  onClick={() =>
                    void db.customerOrders.update(o.id, {
                      status: 'rejected',
                      updatedAt: nowIso(),
                    })
                  }
                >
                  {t('ordersReject')}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      <Link to="/m" className="btn-secondary block text-center">
        {t('ordersOpenCatalog')}
      </Link>
    </div>
  )
}
