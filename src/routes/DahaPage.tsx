import { Link } from 'react-router-dom'

const links = [
  { to: '/teklif', label: 'Hızlı teklif' },
  { to: '/plan', label: 'Gün gün plan' },
  { to: '/kar', label: 'Kârlılık' },
  { to: '/isyerleri', label: 'İş yerleri / tedarik' },
  { to: '/m', label: 'Müşteri kataloğu' },
  { to: '/siparisler', label: 'Gelen müşteri siparişleri' },
  { to: '/ayarlar', label: 'Ayarlar' },
]

export function DahaPage() {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-moss">Daha fazla</h2>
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
