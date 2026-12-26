import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { secondaryButton } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { useDeviceSettings } from '../settings/store.ts'
import { useWakeLock } from './useWakeLock.ts'

/** Header of the pages that show a scramble; also keeps the screen on. */
export function ScrambleActions({ isShown }: { isShown: boolean }) {
  const { t } = useTranslation()
  const [{ scramble }] = useDeviceSettings()
  const { pathname } = useLocation()
  const isAwake = useWakeLock(isShown && scramble.keepAwake)
  return (
    <>
      {isAwake && (
        <span className="ml-2 flex items-center gap-1.5 text-xs leading-4 text-muted">
          <Icon name="screenOn" size={16} />
          {t('scramble.screenOn')}
        </span>
      )}
      <Link
        to="/scramble/history"
        state={{ from: pathname }}
        aria-label={t('scramble.history')}
        className="flex size-11 shrink-0 items-center justify-center rounded-chip"
      >
        <Icon name="history" />
      </Link>
    </>
  )
}

export function MakingFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-start gap-3">
      <p role="alert">{t('scramble.failed')}</p>
      <button type="button" onClick={onRetry} className={secondaryButton}>
        {t('scramble.retry')}
      </button>
    </div>
  )
}

/** Stays above the navigation, where the thumb is. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] -mx-5 flex gap-2.5 bg-bg px-5 py-3 lg:bottom-0">
      {children}
    </div>
  )
}
