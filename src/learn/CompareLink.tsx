import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router'
import { secondaryButton } from '../components/controls.tsx'
import { comparePath, type LessonStep } from './path.ts'

/** From "Memorizing" to its scramble, solved letter by letter. */
export function CompareLink({ step }: { step: LessonStep }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const address = `${pathname}?${new URLSearchParams({ ...Object.fromEntries(params), chapter: 'tracing' })}`
  return (
    <Link
      to={comparePath(step)}
      state={{ from: address, isBefore: true }}
      // A lesson opened without a chapter shows the one where the reader stopped. The way back needs this one, also after a reload.
      onClick={() => history.replaceState(history.state, '', address)}
      className={secondaryButton}
    >
      {t('solves.compareLetters')}
    </Link>
  )
}
