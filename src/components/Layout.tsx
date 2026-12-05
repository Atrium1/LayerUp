import { NavLink, Outlet } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Logo } from './Logo'
import { useI18n } from '../i18n/I18nProvider'
import { useProfile } from '../hooks/useWorkshop'
import { db } from '../lib/db/dexie'
import { OnboardingModal } from './OnboardingModal'

export function Layout() {
  const { t } = useI18n()
  const { profile } = useProfile()
  const primary = useLiveQuery(
    async () =>
      profile
        ? db.printers
            .where('workshopId')
            .equals(profile.workshopId)
            .filter((p) => !p.archivedAt && p.isPrimary)
            .first()
        : undefined,
    [profile?.workshopId],
  )

  const links = [
    { to: '/', label: t('navHome'), end: true },
    { to: '/isler', label: t('navJobs') },
    { to: '/stok', label: t('navFilament') },
    { to: '/urunler', label: t('navProducts') },
    { to: '/daha', label: t('navMore') },
  ]

  return (
    <div className="safe-bottom min-h-dvh">
      <OnboardingModal />
      <header className="app-header sticky top-0 z-20 border-b px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <h1 className="m-0">
            <Logo size={32} aria-label="LayerUp" />
          </h1>
          <span className="truncate text-xs font-medium text-leaf/80">
            {primary?.name ?? 'A1 Combo'}
          </span>
        </div>
      </header>
      <main className="px-4 py-4">
        <Outlet />
      </main>
      <nav
        className="app-nav fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t backdrop-blur"
        aria-label="Main"
      >
        <ul className="grid grid-cols-5 gap-1 px-1 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {links.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'nav-link-active' : ''}`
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
