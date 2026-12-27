import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icon } from '../components/Icon.tsx'
import { pathOf } from '../learn/path.ts'
import { NextStep, StepBar } from '../learn/PathParts.tsx'
import { Page } from '../shell/Page.tsx'
import { progressOf, useSolveRecords } from './progress.ts'
import { SOLVES } from './solves.ts'

export const SOLVES_PATH = pathOf('solves')
/** The number of a solve as the key of its texts. */
export type SolveNumber = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10'

/** A step of the learning path. */
export function SolvesPage() {
  const { t } = useTranslation()
  const records = useSolveRecords() ?? []
  return (
    <Page title={t('solves.title')} back="/learn">
      <StepBar step="solves" />
      <p className="max-w-prose">{t('solves.intro')}</p>
      <ol className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
        {SOLVES.map((_, index) => {
          const number = `${index + 1}` as SolveNumber
          const { isFinished, place } = progressOf(records, index + 1)
          const isStarted = !isFinished && place?.part !== undefined && place.part !== 'scramble'
          const dot = isFinished ? 'border-accent bg-accent text-on-accent' : isStarted ? 'border-accent-strong' : 'border-border text-muted'
          return (
            <li key={number}>
              <Link to={`${SOLVES_PATH}/${number}`} className="flex min-h-15 items-center gap-3 rounded-card px-3.5 py-2.5 -outline-offset-2">
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold ${dot}`}>
                  {isFinished ? <Icon name="check" size={16} /> : number}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">{t(`solves.names.${number}`)}</span>
                  <span className="text-[13px] leading-[19px] text-muted">{t(`solves.news.${number}`)}</span>
                </span>
                {isFinished && <span className="sr-only">{t('solves.finished')}</span>}
                {isStarted && <span className="text-[13px] text-accent-text">{t('solves.started')}</span>}
                <Icon name="forward" size={16} />
              </Link>
            </li>
          )
        })}
      </ol>
      <NextStep step="solves" />
    </Page>
  )
}
