import { useTranslation } from 'react-i18next'
import { db } from '../data/db.ts'
import { watchSaving } from '../shell/unsaved.ts'
import { passStep, resumeAddress, stepAfter, type Step } from './path.ts'
import { useFinishedChapters, useOldChapters } from './progress.ts'

const NOTHING: ReadonlySet<string> = new Set()

/** The way on at the end of a step. `pass` moves the card on Home forward, and marks `chapter` as read. */
export function useNextStep(step: Step, chapter?: string) {
  const { t } = useTranslation()
  const finished = useFinishedChapters() ?? NOTHING
  const old = useOldChapters() ?? NOTHING
  const next = stepAfter(finished, old, step)
  return {
    to: next ? resumeAddress(finished, next) : '/learn',
    /** For Learn, which opens before this is stored. */
    state: next ? undefined : { passed: step },
    label: next ? t('path.nextStep', { step: t(`path.steps.${next}`) }) : t('learn.finish'),
    pass: () => watchSaving(passStep(db, step, chapter), { opensPage: true }),
  }
}
