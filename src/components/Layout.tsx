import { NavLink, Outlet } from 'react-router-dom'
import { Logo } from './Logo'
import { useI18n } from '../i18n/I18nProvider'

export function Layout() {
  const { t } = useI18n()
  const links = [
    { to: '/', label: t('navHome'), end: true },
    { to: '/isler', label: t('navJobs') },
    { to: '/stok', label: t('navFilament') },
    { to: '/urunler', label: t('navProducts') },
    { to: '/daha', label: t('navMore') },
  ]

  return (
    <div className="safe-bottom min-h-dvh">
      <header className="app-header sticky top-0 z-20 border-b px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between">
          <h1 className="m-0">
            <Logo size={32} />
          </h1>
          <span className="text-xs font-medium text-leaf/80">A1 Combo</span>
        </div>
      </header>
      <main className="px-4 py-4">
        <Outlet />
      </main>
      <nav className="app-nav fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t backdrop-blur">
        <ul className="grid grid-cols-5 gap-1 px-1 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {links.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `flex flex-col items-center rounded-xl px-1 py-2 text-[0.7rem] font-semibold ${
                    isActive ? 'bg-mint text-moss' : 'text-ink/60'
                  }`
                }
              >
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
