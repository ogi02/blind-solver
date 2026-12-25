// What is shown while cards or cases wait for their learning steps.
import type { TFunction } from 'i18next'
import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { primaryButton } from '../components/controls.tsx'
import { readyCards, type Progress, type Queue } from './schedule.ts'
import { Finished } from './Session.tsx'

const SECOND = 1000
const MINUTE = 60 * SECOND

/** "9 min", or "40 s" in the last minute. Rounded up. */
function formatWait(t: TFunction, wait: number) {
  const seconds = Math.ceil(wait / SECOND)
  return seconds < 60 ? t('wait.seconds', { number: seconds }) : t('wait.minutes', { number: Math.ceil(wait / MINUTE) })
}

/** Until the text changes. */
const untilChange = (wait: number) => ((wait - 1) % (wait > MINUTE ? MINUTE : SECOND)) + 1

type CountdownProps = {
  what: 'card' | 'case'
  queue: Queue
  progress: ReadonlyMap<string, Progress>
  now: number
  /** Has to render this again with the new time. */
  onTick: () => void
  /** Only the cards that wait, below the numbers of the others. */
  isRest?: boolean
}

export function Countdown({ what, queue, progress, now, onTick, isRest = false }: CountdownProps) {
  const { t } = useTranslation()
  const { waiting } = queue
  const ready = readyCards(queue).length
  const waitOf = (index: number) => (waiting.length ? progress.get(waiting.at(index)!.id)!.due - now : null)
  const first = waitOf(0)
  const last = waitOf(-1)
  useEffect(() => {
    if (first === null || last === null) return
    const timer = setTimeout(onTick, Math.min(untilChange(first), untilChange(last)))
    return () => clearTimeout(timer)
  }, [now, first, last, onTick])

  if (first === null || last === null) return ready && !isRest ? t(`wait.${what}.ready`, { count: ready }) : null
  const next = formatWait(t, first)
  const end = formatWait(t, last)
  const all = ready + waiting.length
  const both = all === 2 ? 'Both' : 'All'
  if (isRest) return t('wait.more', { number: waiting.length, end })
  if (ready) return t(`wait.${what}.ready${both}`, { count: ready, all, end })
  if (all === 1) return t(`wait.${what}.next`, { next })
  return next === end ? t(`wait.${what}.same`, { all, end }) : t(`wait.${what}.next${both}`, { next, all, end })
}

type ContinueProps = { what: 'card' | 'case'; queue: Queue; onContinue: () => void }

/** For the end of a session: appears when something is ready again. */
export function ContinueButton({ what, queue, onContinue }: ContinueProps) {
  const { t } = useTranslation()
  const isReady = readyCards(queue).length > 0
  return (
    <>
      {/* Always the same words, so that they are read only once. */}
      <p role="status" className="sr-only">
        {isReady && t(`wait.${what}.announce`)}
      </p>
      {isReady && (
        <button type="button" onClick={onContinue} className={primaryButton}>
          {t('wait.continue')}
        </button>
      )}
    </>
  )
}

export function DoneForNow({ children, ...countdown }: CountdownProps & { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <Finished title={t('wait.done')} text={<Countdown {...countdown} />}>
      {children}
    </Finished>
  )
}
