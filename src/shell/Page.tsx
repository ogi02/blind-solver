import type { MouseEvent, ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { Icon } from '../components/Icon.tsx'
import { useStorageFailed } from '../data/live.ts'

type PageProps = {
  title: string
  /** Shows a back button to this address. Leave out for the main tabs. */
  back?: string
  /** `back` is the entry before this one in the history: goes there, like the phone's back button, not to a new entry. */
  backInHistory?: boolean
  /** What the page at `back` needs to know. */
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

type BackLinkProps = {
  ref?: Ref<HTMLAnchorElement>
  to: string
  inHistory?: boolean
  replace?: boolean
  state?: unknown
  label?: string
  /** Can keep the link from doing anything with `preventDefault`. */
  onClick?: (event: MouseEvent) => void
  className: string
  children: ReactNode
}

/** With `inHistory`, `to` is the entry before this one. `label` is for screen readers. */
export function BackLink({ ref, to, inHistory, replace, state, label, onClick, className, children }: BackLinkProps) {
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
        if (event.defaultPrevented || !inHistory || event.ctrlKey || event.metaKey || event.shiftKey) return
        event.preventDefault()
        void navigate(-1)
      }}
      aria-label={label}
      className={className}
    >
      {children}
    </Link>
  )
}

/** Header and content of one screen; also sets the document title. */
export function Page({ title, back, backInHistory, backState, actions, children }: PageProps) {
  const { t } = useTranslation()
  return (
    <>
      <title>{`${title} · Blind Learner`}</title>
      <header
        className={`flex items-center gap-1 pt-[calc(12px+env(safe-area-inset-top))] pb-1 lg:pt-6 ${back ? 'px-3' : 'pr-3 pl-5'}`}
      >
        {back && (
          <BackLink to={back} inHistory={backInHistory} state={backState} label={t('common.back')} className="flex size-11 items-center justify-center rounded-chip">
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
        {children}
      </main>
    </>
  )
}
