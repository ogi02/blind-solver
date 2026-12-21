import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icon } from '../components/Icon.tsx'

type PageProps = {
  title: string
  /** Shows a back button to this address. Leave out for the main tabs. */
  back?: string
  /** On the right of the header. */
  actions?: ReactNode
  children: ReactNode
}

/** Header and content of one screen; also sets the document title. */
export function Page({ title, back, actions, children }: PageProps) {
  const { t } = useTranslation()
  return (
    <>
      <title>{`${title} · Blind Learner`}</title>
      <header
        className={`flex items-center gap-1 pt-[calc(12px+env(safe-area-inset-top))] pb-1 lg:pt-6 ${back ? 'px-3' : 'pr-3 pl-5'}`}
      >
        {back && (
          <Link to={back} aria-label={t('common.back')} className="flex size-11 items-center justify-center rounded-chip">
            <Icon name="back" />
          </Link>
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
      <main className="flex flex-col gap-5 px-5 pt-2 pb-8">{children}</main>
    </>
  )
}
