import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icon } from '../components/Icon.tsx'
import { account, useAccount, type SyncStatus as Status } from './account.ts'

const LOOK = {
  synced: { icon: 'synced', colour: 'text-accent-text' },
  syncing: { icon: 'syncing', colour: 'text-info' },
  offline: { icon: 'offline', colour: 'text-muted' },
  unavailable: { icon: 'syncFailed', colour: 'text-danger' },
  expired: { icon: 'syncFailed', colour: 'text-danger' },
  failed: { icon: 'syncFailed', colour: 'text-danger' },
} as const satisfies Record<Status, { icon: string; colour: string }>

export function SyncIcon({ status, size }: { status: Status; size?: number }) {
  return (
    <span className={LOOK[status].colour}>
      <Icon name={LOOK[status].icon} size={size} />
    </span>
  )
}

/** Cloud icon that syncs on tap. After an expired login, a button with text that opens the login. Hidden without an account. */
export function SyncButton({ withText = false }: { withText?: boolean }) {
  const { t } = useTranslation()
  const { email, status } = useAccount()
  if (email === null) return null
  const text = t(`sync.${status}`)
  const className = `flex min-h-11 min-w-11 items-center gap-2 rounded-chip ${withText ? 'px-3 text-left text-xs text-muted' : 'justify-center'}`
  const content = (
    <>
      <SyncIcon status={status} size={withText ? 20 : 22} />
      {withText && text}
    </>
  )
  if (status === 'expired') {
    return (
      <Link
        to="/login"
        className={withText ? className : 'flex min-h-11 items-center rounded-chip border border-danger px-2 text-[13px] font-semibold whitespace-nowrap text-danger'}
      >
        {withText ? content : t('account.logInAgain')}
      </Link>
    )
  }
  return (
    <button
      type="button"
      aria-label={withText ? undefined : text}
      title={t('sync.now')}
      onClick={() => void account.run()}
      className={className}
    >
      {content}
    </button>
  )
}
