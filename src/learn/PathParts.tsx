// What the pages of the learning path have in common.
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { primaryButton } from '../components/controls.tsx'
import { STEPS, type Step } from './path.ts'
import { useNextStep } from './useNextStep.ts'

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

/** With `label`, another word for the same. */
export function NextStep({ step, chapter, label, className = primaryButton }: { step: Step; chapter?: string; label?: string; className?: string }) {
  const next = useNextStep(step, chapter)
  return (
    <Link to={next.to} state={next.state} onClick={next.pass} className={`${className} py-1.5 text-center`}>
      {label ?? next.label}
    </Link>
  )
}
