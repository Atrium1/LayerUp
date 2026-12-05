import { Link } from 'react-router-dom'
import { useI18n } from '../i18n/I18nProvider'

export function DahaPage() {
  const { t } = useI18n()
  const links = [
    { to: '/teklif', label: t('moreQuote') },
    { to: '/plan', label: t('morePlan') },
    { to: '/kar', label: t('moreReports') },
    { to: '/musteriler', label: t('moreCustomers') },
    { to: '/yazicilar', label: t('printersTitle') },
    { to: '/isyerleri', label: t('moreWorkplaces') },
    { to: '/m', label: t('moreCatalog') },
    { to: '/siparisler', label: t('moreOrders') },
    { to: '/ayarlar', label: t('moreSettings') },
  ]

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-moss">{t('moreTitle')}</h2>
      <div className="space-y-2">
        {links.map((l) => (
          <Link key={l.to} to={l.to} className="card-panel block p-4 font-semibold">
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  )
}
