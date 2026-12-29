import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { secondaryButton, SegmentedControl } from '../components/controls.tsx'
import { Disclosure } from '../components/Disclosure.tsx'
import { Icon } from '../components/Icon.tsx'
import { METHODS, type MethodId, type PieceType } from '../cube'
import { longMethodName } from '../settings/labels.ts'
import { PieceGroups } from '../settings/PieceGroups.tsx'
import { ALL_PIECE_TYPES } from '../settings/schema.ts'
import { useStorageFailed } from '../data/live.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { usePlaceState } from '../shell/usePlace.ts'
import { Blocks } from './Blocks.tsx'
import { getLesson } from './lesson.ts'
import { currentStep, resumeAddress, stepProgress, STEPS, type Step } from './path.ts'
import { NextStep, StepBar } from './PathParts.tsx'
import { chapterId, useFinishedChapters, useOldChapters } from './progress.ts'
import { useContinueCard } from './useContinueCard.ts'

/** How long Learn waits for the progress, in ms. Normally it takes a few. */
const GIVE_UP_AFTER = 1000

/**
 * Whether the steps are one row, because they are behind the learner: there is no Continue card, and lessons for other
 * methods are being learned (#128). Decided once, so that nothing folds or unfolds while Learn is on the screen. `null`
 * until it is known. A database that cannot be read, or does not answer, leaves them open.
 */
function useIsPathBehind() {
  const [{ learning }] = useUserSettings()
  const { state } = useLocation() as { state: { passed?: Step } | null }
  const card = useContinueCard(state?.passed)
  const hasFailed = useStorageFailed()
  const [isBehind, setBehind] = useState<boolean | null>(null)
  useEffect(() => {
    const timer = setTimeout(() => setBehind((now) => now ?? false), GIVE_UP_AFTER)
    return () => clearTimeout(timer)
  }, [])
  if (isBehind !== null) return isBehind
  const learnsOthers = Object.values(learning).some((methods) => methods.some((id) => id !== 'op'))
  const decided = !learnsOthers || hasFailed ? false : card === undefined ? null : card === null
  if (decided !== null) setBehind(decided)
  return decided
}

export function LearnPage() {
  const { t } = useTranslation()
  const [{ learning }] = useUserSettings()
  const [show, setShow] = usePlaceState<'learning' | 'all'>('show', 'learning')
  // The lessons on OP are steps of the path.
  const methodsOf = (type: PieceType) => METHODS[type].filter(({ id }) => id !== 'op' && (show === 'all' || learning[type].includes(id)))
  const isPathBehind = useIsPathBehind()
  const types = ALL_PIECE_TYPES.filter((type) => methodsOf(type).length > 0)
  // For a moment.
  if (isPathBehind === null) return <Page title={t('pages.learn.title')}>{null}</Page>
  return (
    <Page title={t('pages.learn.title')}>
      {isPathBehind ? <FoldedPath /> : <Path />}
      <GuideCard name="fails" sign="?" />
      <div className="mt-2 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h2 className="font-semibold">{t('path.otherMethods')}</h2>
          <SegmentedControl
            label={t('learn.show')}
            options={[
              { value: 'learning', label: t('learn.learning') },
              { value: 'all', label: t('learn.all') },
            ]}
            value={show}
            onChange={setShow}
          />
        </div>
        {types.length === 0 && <p className="text-sm text-muted">{t('path.noOthers')}</p>}
      </div>
      <PieceGroups types={types} bigCubesFirst={<GuideCard name="bigblind" sign="5×5" />}>
        {(type) => (
          <ul className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
            {methodsOf(type).map(({ id }) => (
              <li key={id}>
                <MethodRow type={type} method={id} />
              </li>
            ))}
          </ul>
        )}
      </PieceGroups>
      {/* Its own heading, so that it does not look like a part of the big cubes. */}
      <section className="flex flex-col gap-3.5">
        <h2 className="font-semibold">{t('multiblind.heading')}</h2>
        <GuideCard name="multiblind" sign="×3" />
      </section>
    </Page>
  )
}

const NOTHING: ReadonlySet<string> = new Set()

/** The eight steps to the first blind solve. */
function Path() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="path" className="flex flex-col gap-2">
      <h2 id="path" className="font-semibold">
        {t('path.title')}
      </h2>
      <div className="rounded-card border border-border bg-surface">
        <Steps />
      </div>
    </section>
  )
}

/** How the learner left the row, for the next time that Learn is opened, until the app is reloaded. */
let wasOpened = false

/** The steps as one row, which opens them. */
function FoldedPath() {
  const { t } = useTranslation()
  const [isOpen, setOpen] = usePlaceState('steps', wasOpened)
  const finished = useFinishedChapters()
  const old = useOldChapters()
  const current = finished && old && currentStep(finished, old)
  const count = STEPS.length
  return (
    <Disclosure
      title={t('path.title')}
      note={current ? t('path.card', { number: STEPS.indexOf(current) + 1, count, step: t(`path.steps.${current}`) }) : t('path.count', { count })}
      isOpen={isOpen}
      onToggle={(open) => {
        wasOpened = open
        setOpen(open)
      }}
    >
      <Steps />
    </Disclosure>
  )
}

function Steps() {
  const { t } = useTranslation()
  const known = useFinishedChapters()
  const finished = known ?? NOTHING
  const old = useOldChapters()
  // Not marked until both are known.
  const current = known && old && currentStep(known, old)
  return (
    <ol className="divide-y divide-surface-2">
      {STEPS.map((step, index) => {
        const { isPassed, isFinished } = stepProgress(finished, step)
        const dot = isFinished ? 'border-accent bg-accent text-on-accent' : step === current ? 'border-accent-strong' : 'border-border text-muted'
        return (
          <li key={step}>
            <Link
              to={resumeAddress(finished, step)}
              aria-current={step === current ? 'step' : undefined}
              className="flex min-h-15 items-center gap-3 rounded-card px-3.5 py-2.5 -outline-offset-2"
            >
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold ${dot}`}>
                {isFinished ? <Icon name="check" size={16} /> : index + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{t(`path.steps.${step}`)}</span>
                <span className="text-[13px] leading-[19px] text-muted">
                  <StepStatus finished={finished} step={step} />
                </span>
              </span>
              {isPassed && !isFinished && <span className="text-[13px] font-semibold text-accent-text">{t('path.open')}</span>}
              <Icon name="forward" size={16} />
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

/** How far a step is, or what it is about. */
function StepStatus({ finished, step }: { finished: ReadonlySet<string>; step: Step }) {
  const { t } = useTranslation()
  const { parts, practice, isPassed, isFinished } = stepProgress(finished, step)
  if (isFinished) return t('start.done')
  if (step === 'letters') return t('learn.lettersMeta')
  if (step === 'notation') return `${t('learn.notationMeta')} · ${t('path.optional')}`
  if (step === 'solves') return parts.done ? t('solves.count', parts) : t('solves.meta')
  // Step 7 has only its practice.
  const isRead = parts.total > 0 ? parts.done === parts.total : isPassed || practice.done > 0
  return [
    !isRead && (parts.done ? t('learn.progress', { percent: Math.round((100 * parts.done) / parts.total) }) : t('path.notStarted')),
    // From the start it would only be one more thing to read.
    practice.total > 0 && (isRead || isPassed || practice.done > 0) && t('path.practice', practice),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** A guide, with what is read of it, or what it is about. */
function GuideCard({ name, sign }: { name: 'multiblind' | 'bigblind' | 'fails'; sign: string }) {
  const { t } = useTranslation()
  const status = useChapterStatus(name)
  return (
    <Link to={`/learn/${name}`} className="flex items-center gap-3.5 rounded-card border border-border bg-surface px-4 py-3">
      <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-surface-2 font-mono font-bold text-accent-text">
        {sign}
      </span>
      <span className="flex flex-1 flex-col">
        <span className="font-semibold">{t(`${name}.title`)}</span>
        <span className="text-[13px] text-muted">{status ?? t(`${name}.meta`)}</span>
      </span>
      <Icon name="forward" size={16} />
    </Link>
  )
}

/** How much of a lesson or guide is read. `null` if nothing, or if there is no such lesson. */
function useChapterStatus(name: string) {
  const { t, i18n } = useTranslation()
  const finished = useFinishedChapters()
  const chapters = getLesson(name, i18n.language)?.chapters ?? []
  const done = chapters.filter(({ id }) => finished?.has(chapterId(name, id))).length
  if (!done) return null
  return done === chapters.length ? t('learn.done') : t('learn.progress', { percent: Math.round((100 * done) / chapters.length) })
}

function MethodRow({ type, method }: { type: PieceType; method: MethodId }) {
  const { t, i18n } = useTranslation()
  const [{ active }] = useUserSettings()
  const id = `${type}/${method}`
  const status = useChapterStatus(id)
  const lesson = getLesson(id, i18n.language)
  const row = 'flex min-h-15 items-center gap-2.5 px-4 py-2.5'

  const content = (
    <>
      <span className="flex flex-1 flex-col">
        <span className="font-semibold">{longMethodName(type, method)}</span>
        <span className="text-[13px] text-muted">{lesson ? (status ?? t('learn.notStarted')) : t('common.comingSoon')}</span>
      </span>
      {active[type] === method && (
        <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-on-accent">{t('learn.active')}</span>
      )}
    </>
  )
  if (!lesson) return <div className={row}>{content}</div>
  return (
    <Link to={`/learn/${id}`} className={`${row} -outline-offset-2`}>
      {content}
      <Icon name="forward" size={16} />
    </Link>
  )
}

/** `isStep`: as a step of the learning path. */
export function NotationPage({ isStep = false }: { isStep?: boolean }) {
  const { t, i18n } = useTranslation()
  return (
    <Page title={t('learn.notation')} back="/learn">
      {isStep && <StepBar step="notation" />}
      {isStep && (
        <div className="flex items-center justify-between gap-3">
          <p>{t('path.known')}</p>
          <NextStep step="notation" label={t('path.skip')} className={secondaryButton} />
        </div>
      )}
      {getLesson('notation', i18n.language)!.chapters.map(({ id, title, blocks }) => (
        <section key={id} className="flex flex-col gap-2">
          <h2 className="text-[13px] font-semibold text-muted">{title}</h2>
          <Blocks blocks={blocks} type="edge" />
        </section>
      ))}
      {isStep && <NextStep step="notation" />}
    </Page>
  )
}
