import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router'
import { secondaryButton } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { db } from '../data/db.ts'
import { withEvent } from '../settings/schema.ts'
import { useDeviceSettings } from '../settings/store.ts'
import { NotSaved } from '../shell/Page.tsx'
import { useIsUnsaved, watchSaving } from '../shell/unsaved.ts'
import { FailsLink } from './FailsLink.tsx'
import { useFinishedChapters } from './progress.ts'
import { isStageDone, setStageDone, STAGE_EVENTS, type Stage } from './path.ts'

const NOTHING: ReadonlySet<string> = new Set()
const rowId = (stage: Stage) => `stage-${stage}`

/** At its stage, because the top of the page is often out of view there. */
function UnsavedTick({ stage }: { stage: Stage }) {
  return useIsUnsaved(rowId(stage)) && <NotSaved className="px-3.5 pb-3.5" />
}

/** What there is to practise in a step of the learning path, to tick one after another. The open one is in the address, so that the way back leads to it. */
export function Checklist({ items }: { items: readonly { id: string; title: string; body: ReactNode }[] }) {
  const { t } = useTranslation()
  const finished = useFinishedChapters() ?? NOTHING
  const { pathname } = useLocation()
  const [params, setParams] = useSearchParams()
  const [, setDevice] = useDeviceSettings()
  const stages = items.map(({ id }) => id as Stage)
  /** The first one that is not ticked. */
  const current = stages.find((stage) => !isStageDone(finished, stage)) ?? null
  const open = params.get('stage') ?? current
  const count = stages.filter((stage) => isStageDone(finished, stage)).length
  const chapter = params.get('chapter') ?? 'practice'

  /** `null` for the current one. */
  const setOpen = (stage: Stage | 'none' | null) =>
    setParams({ chapter, ...(stage && { stage }) }, { replace: true, preventScrollReset: true, state: { keepFocus: true } })
  const save = (stage: Stage, isDone: boolean) => watchSaving(setStageDone(db, stage, isDone), { place: rowId(stage) })
  const tick = (stage: Stage) => {
    save(stage, true)
    setOpen(null)
    // The button goes away with the text of the stage.
    const next = stages.find((other) => other !== stage && !isStageDone(finished, other)) ?? stage
    document.getElementById(rowId(next))?.focus()
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div aria-hidden="true" className="h-1.5 rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent-strong" style={{ width: `${(100 * count) / stages.length}%` }} />
      </div>
      <p role="status" className="text-sm text-muted">
        {count === stages.length ? t(stages.includes('wholeBlind') ? 'start.solvedBlind' : 'start.practiceDone') : t('start.stagesDone', { done: count, total: stages.length })}
      </p>
      <ol className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
        {items.map(({ id, title, body }, index) => {
          const stage = id as Stage
          const isDone = isStageDone(finished, stage)
          const isOpen = open === stage
          const address = `${pathname}?chapter=${chapter}&stage=${stage}`
          const dot = isDone ? 'border-accent bg-accent text-on-accent' : stage === current ? 'border-accent-strong' : 'border-border text-muted'
          return (
            <li key={stage}>
              <h3>
                <button
                  id={rowId(stage)}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={isOpen ? `${rowId(stage)}-text` : undefined}
                  onClick={() => setOpen(isOpen ? 'none' : stage)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-card px-3.5 py-2.5 text-left font-semibold -outline-offset-2"
                >
                  <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm ${dot}`}>
                    {isDone ? <Icon name="check" size={16} /> : index + 1}
                  </span>
                  <span className={`flex-1 ${isDone ? 'text-muted' : ''}`}>{title}</span>
                  {isDone && <span className="sr-only">{t('start.done')}</span>}
                </button>
              </h3>
              {isOpen && (
                <div id={`${rowId(stage)}-text`} className="flex flex-col gap-3 px-3.5 pb-4">
                  {body}
                  <Link
                    to="/scramble"
                    state={{ from: address, isPractice: true }}
                    onClick={() => setDevice((s) => withEvent(s, STAGE_EVENTS[stage]))}
                    className={secondaryButton}
                  >
                    {t('start.scrambler')}
                  </Link>
                  <button type="button" onClick={() => (isDone ? save(stage, false) : tick(stage))} className={secondaryButton}>
                    {t(isDone ? 'start.undo' : 'start.tick')}
                  </button>
                  <FailsLink practice={address} event={STAGE_EVENTS[stage]} className="-mt-1 -mb-2 self-center" />
                </div>
              )}
              <UnsavedTick stage={stage} />
            </li>
          )
        })}
      </ol>
      {current && <p className="text-sm text-muted">{t('start.canWait')}</p>}
    </div>
  )
}
