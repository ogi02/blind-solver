import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useMatch } from 'react-router'
import { Icon } from '../components/Icon.tsx'
import { SyncButton } from '../sync/SyncStatus.tsx'
import { Logo } from './Logo.tsx'
import { useOrigin } from './origin.ts'

const TABS = [
  { to: '/', name: 'home' },
  { to: '/learn', name: 'learn' },
  { to: '/pairs', name: 'pairs' },
  { to: '/train', name: 'train' },
  { to: '/scramble', name: 'scramble' },
] as const

function BottomNav() {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t('nav.label')}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-surface-2 bg-bg px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-[960px] grid-cols-5">
        {TABS.map(({ to, name }) => (
          <li key={to}>
            <NavLink
              to={to}
              className="flex h-(--bottom-nav-height) flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted -outline-offset-2 aria-[current=page]:text-accent-text"
            >
              <Icon name={name} />
              {t(`nav.${name}`)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

const sidebarLink =
  'flex h-11 items-center gap-3 rounded-chip px-3 text-[15px] font-medium text-muted aria-[current=page]:bg-surface-2 aria-[current=page]:text-text'

function Sidebar() {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t('nav.label')}
      className="fixed inset-y-0 left-0 hidden w-58 flex-col gap-1 border-r border-surface-2 px-3.5 py-5 lg:flex"
    >
      <div className="flex items-center gap-2.5 px-2.5 pt-1 pb-4.5 text-base font-bold">
        <Logo />
        Blind Learner
      </div>
      {TABS.map(({ to, name }) => (
        <NavLink key={to} to={to} className={sidebarLink}>
          <Icon name={name} size={20} />
          {t(`nav.${name}`)}
        </NavLink>
      ))}
      <div className="mt-auto">
        <SyncButton withText />
      </div>
      <NavLink to="/settings" className={sidebarLink}>
        <Icon name="settings" size={20} />
        {t('nav.settings')}
      </NavLink>
    </nav>
  )
}

/** Bottom bar on phones and tablets, sidebar from 1280px. Neither on a page opened from the first setup, and no bar where a solve is followed step by step. `children` are for a page outside its routes. */
export function Shell({ children }: { children?: ReactNode }) {
  const { isInSetup } = useOrigin()
  // These need the height, and have their own buttons at the bottom.
  const isSolve = useMatch('/learn/path/solves/:number')
  const isCompare = useMatch('/learn/path/:step/compare')
  const hasBottomNav = !isSolve && !isCompare
  return (
    <>
      {!isInSetup && <Sidebar />}
      <div className={isInSetup ? 'pb-[env(safe-area-inset-bottom)]' : `${hasBottomNav ? 'pb-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] lg:pb-0' : ''} lg:pl-58`}>
        <div className="mx-auto max-w-[960px]">
          {children ?? <Outlet />}
        </div>
      </div>
      {!isInSetup && hasBottomNav && <BottomNav />}
    </>
  )
}
