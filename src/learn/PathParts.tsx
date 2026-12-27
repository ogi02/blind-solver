// What the pages of the learning path have in common.
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { primaryButton } from '../components/controls.tsx'
import { db } from '../data/db.ts'
import { passStep, resumeAddress, STEPS, type Step } from './path.ts'
import { useFinishedChapters } from './progress.ts'

const NOTHING: ReadonlySet<string> = new Set()

/** Where the reader is in the path, at the top of a step. */
export function StepBar({ step }: { step: Step }) {
  const { t } = useTranslation()
  const index = STEPS.indexOf(step)
  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden="true" className="flex gap-1">
        {STEPS.map((other, at) => (
          <span key={other} className={`h-1 flex-1 rounded-full ${at <= index ? 'bg-accent-strong' : 'bg-surface-2'}`} />
        ))}
      </div>
      <p className="text-[13px] text-muted">{t('path.step', { number: index + 1, count: STEPS.length })}</p>
    </div>
  )
}

/** The way on at the end of a step. `pass` moves the card on Home forward, and marks `chapter` as read. */
export function useNextStep(step: Step, chapter?: string) {
  const { t } = useTranslation()
  const finished = useFinishedChapters() ?? NOTHING
  const next = STEPS.at(STEPS.indexOf(step) + 1)
  return {
    to: next ? resumeAddress(finished, next) : '/learn',
    label: next ? t('path.nextStep', { step: t(`path.steps.${next}`) }) : t('learn.finish'),
    pass: () => void passStep(db, step, chapter),
  }
}

/** With `label`, another word for the same. */
export function NextStep({ step, chapter, label, className = primaryButton }: { step: Step; chapter?: string; label?: string; className?: string }) {
  const next = useNextStep(step, chapter)
  return (
    <Link to={next.to} onClick={next.pass} className={`${className} text-center`}>
      {label ?? next.label}
    </Link>
  )
}
