import type { MouseEvent, ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { Icon } from '../components/Icon.tsx'
import { useStorageFailed } from '../data/live.ts'
import { goBackTo } from './place.ts'
import { useIsUnsaved } from './unsaved.ts'

type PageProps = {
  title: string
  /** Shows a back button to this address, to the place that was left there. Leave out for the main tabs. */
  back?: string
  /** What the page at `back` needs to know if the user did not come from there. */
  backState?: unknown
  /** On the right of the header. */
  actions?: ReactNode
  children: ReactNode
}

/** Says when the browser blocks the storage, and nothing otherwise. */
export function StorageNotice() {
  const { t } = useTranslation()
  if (!useStorageFailed()) return null
  return (
    <p role="alert" className="rounded-card border border-danger px-4 py-3 text-sm">
      {t('common.storageFailed')}
    </p>
  )
}

/** That something the user did was not saved, such as a finished chapter. */
export function NotSaved({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <p role="alert" className={`text-sm text-danger ${className}`}>
      {t('pairs.failed')}
    </p>
  )
}

type BackLinkProps = {
  ref?: Ref<HTMLAnchorElement>
  to: string
  replace?: boolean
  state?: unknown
  label?: string
  /** Can keep the link from doing anything with `preventDefault`. */
  onClick?: (event: MouseEvent) => void
  className: string
  children: ReactNode
}

/**
 * Only for ways back, not for ways on: those are a `Link`, also to a page that was open before.
 * To the place that was left on the page at `to`, like the phone's back button. `state` and `replace` are for a user who did
 * not come from there. `label` is for screen readers.
 */
export function BackLink({ ref, to, replace, state, label, onClick, className, children }: BackLinkProps) {
  const navigate = useNavigate()
  return (
    <Link
      ref={ref}
      to={to}
      replace={replace}
      state={state}
      onClick={(event) => {
        onClick?.(event)
        // With a key pressed, the browser opens the address in a new tab.
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return
        if (goBackTo(to, () => void navigate(to, { replace, state }))) event.preventDefault()
      }}
      aria-label={label}
      className={className}
    >
      {children}
    </Link>
  )
}

/** Header and content of one screen; also sets the document title. */
export function Page({ title, back, backState, actions, children }: PageProps) {
  const { t } = useTranslation()
  const isUnsaved = useIsUnsaved()
  return (
    <>
      <title>{`${title} · Blind Learner`}</title>
      <header
        className={`flex items-center gap-1 pt-[calc(12px+env(safe-area-inset-top))] pb-1 lg:pt-6 ${back ? 'px-3' : 'pr-3 pl-5'}`}
      >
        {back && (
          <BackLink to={back} state={backState} label={t('common.back')} className="flex size-11 items-center justify-center rounded-chip">
            <Icon name="back" />
          </BackLink>
        )}
        <h1
          data-page-title
          tabIndex={-1}
          className={`outline-none flex min-h-11 flex-1 items-center ${back ? 'text-lg font-semibold' : 'text-2xl font-bold'}`}
        >
          {title}
        </h1>
        {actions}
      </header>
      <main className="flex flex-col gap-5 px-5 pt-2 pb-8">
        <StorageNotice />
        {isUnsaved && <NotSaved />}
        {children}
      </main>
    </>
  )
}
