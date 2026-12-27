// While the cases of a big set are not there, because their file is still loading or could not be loaded.
import { useTranslation } from 'react-i18next'
import { secondaryButton } from '../components/controls.tsx'
import { Page } from '../shell/Page.tsx'
import { loadCaseSet, useLoadFailed, type CaseSet } from './cases.ts'

export function LoadingCases({ set }: { set: CaseSet }) {
  const { t } = useTranslation()
  const hasFailed = useLoadFailed(set)
  if (!hasFailed) return <p className="text-muted">{t('train.loading')}</p>
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p>{t('learn.loadFailed')}</p>
      <button
        type="button"
        onClick={() => {
          void loadCaseSet(set).catch(() => {})
          // The button goes away.
          document.querySelector<HTMLElement>('[data-page-title]')?.focus()
        }}
        className={secondaryButton}
      >
        {t('learn.tryAgain')}
      </button>
    </div>
  )
}

/** For a page that has nothing else to show without them: a moment without anything, or the message. */
export function LoadingCasesPage({ set }: { set: CaseSet }) {
  const { t } = useTranslation()
  if (!useLoadFailed(set)) return null
  return (
    <Page title={t('learn.algs')} back={`/learn/${set.id}`}>
      <LoadingCases set={set} />
    </Page>
  )
}
