import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { useKeys } from '../components/keys.ts'
import { toDisplay } from '../cube'
import { db } from '../data/db.ts'
import { useStorageFailed } from '../data/live.ts'
import { Alg } from '../learn/Blocks.tsx'
import { textLink } from '../learn/LettersLink.tsx'
import { SOLVES_PATH } from '../learn/path.ts'
import { useNextStep } from '../learn/useNextStep.ts'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { PairWords } from '../pairs/PairWords.tsx'
import { useHoldText } from '../picture/colours.ts'
import { FlatCube } from '../picture/CubePicture.tsx'
import { useMemoViews } from '../picture/useMemoViews.tsx'
import { usePlaceNames } from '../picture/usePlaceNames.ts'
import { useTapGuard } from '../review/useTapGuard.ts'
import { useScreenOn } from '../scramble/useWakeLock.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { Help } from './Help.tsx'
import { finishSolve, progressOf, savePlace, useSolveRecords, type SolveProgress } from './progress.ts'
import { SOLVES, scrambledCube } from './solves.ts'
import type { SolveNumber } from './SolvesPage.tsx'
import { SolvingText, TallPair } from './SolvingStep.tsx'
import { findStep, PARTS, solvedPlaces, solveSteps, type Part } from './steps.ts'

/** The button that was used is gone, so its place takes the focus. */
const focusOnMount = (element: HTMLElement | null) => element?.focus({ preventScroll: true })

export function SolvePage() {
  const { number: text = '' } = useParams()
  const number = SOLVES.findIndex((_, index) => `${index + 1}` === text) + 1
  const records = useSolveRecords()
  const hasFailed = useStorageFailed()
  if (!number) return <NotFoundPage />
  // It opens where the reader stopped, so that has to be known first.
  if (!records && !hasFailed) return null
  return <Solve key={number} number={number} saved={progressOf(records ?? [], number)} />
}

function Solve({ number, saved }: { number: number; saved: SolveProgress }) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const { pieceOf } = usePlaceNames(3)
  const hold = useHoldText()
  useScreenOn()

  const solve = SOLVES[number - 1]
  const steps = useMemo(() => solveSteps(solve), [solve])
  const scrambled = useMemo(() => scrambledCube(solve), [solve])
  const views = {
    cornerMemo: useMemoViews({ state: scrambled, type: 'corner', method: 'op', memo: solve.corners }),
    edgeMemo: useMemoViews({ state: scrambled, type: 'edge', method: 'op', memo: solve.edges }),
  }

  const [index, setIndex] = useState(() => (saved.isFinished || !saved.place ? 0 : findStep(steps, saved.place)))
  const [isHelpOpen, setHelpOpen] = useState(false)
  const helpButton = useRef<HTMLButtonElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const step = steps[index]
  const isLast = index === steps.length - 1
  const nextStep = useNextStep('solves')
  const guard = useTapGuard(isLast)
  const goTo = (next: number) => {
    setHelpOpen(false)
    setIndex(next)
    if (next === steps.length - 1) void finishSolve(db, number)
    else if (!saved.isFinished) void savePlace(db, number, steps[next])
  }
  // Not while the help is open: it is about this step.
  useKeys(
    isHelpOpen
      ? {}
      : {
          next: isLast ? undefined : () => goTo(index + 1),
          back:
            index > 0
              ? () => {
                  goTo(index - 1)
                  // The link that had the focus gives way to the button.
                  if (isLast) requestAnimationFrame(() => nextButton.current?.focus({ preventScroll: true }))
                }
              : undefined,
        },
  )
  const startAgain = () => {
    goTo(0)
    // The button goes away.
    document.querySelector<HTMLElement>('[data-page-title]')?.focus()
  }

  const memoOf = (part: Part) =>
    part === 'cornerMemo' ? ({ type: 'corner', memo: solve.corners } as const) : ({ type: 'edge', memo: solve.edges } as const)

  const content = () => {
    switch (step.kind) {
      case 'scramble':
        return {
          picture: <TallPair state={scrambled} label={t('solves.scrambled')} />,
          text: (
            <>
              <p className="text-[17px] leading-6"><Alg className="font-semibold">{solve.scramble}</Alg></p>
              <p>{hold} {t('solves.compare')}</p>
              <p>{t('solves.openEyes')}</p>
            </>
          ),
        }
      case 'solved': {
        const { type } = memoOf(step.part)
        const places = solvedPlaces(scrambled, type)
        const look = (place: number) => ({ grey: !places.includes(place) && place % 9 !== 4, outline: places.includes(place) })
        const pieces = [...new Set(places.map(pieceOf))].join(', ')
        return {
          picture: <FlatCube state={scrambled} look={look} />,
          text: <p>{t(type === 'corner' ? 'solves.solvedCorners' : 'solves.solvedEdges', { pieces })}</p>,
        }
      }
      case 'trace':
        return views[step.part as keyof typeof views][step.index]
      case 'words': {
        const { type, memo } = memoOf(step.part)
        const isOdd = memo.length % 2 === 1
        const last = toDisplay(memo.at(-1)!, letters)
        return {
          words: <PairWords type={type} memo={memo} story={type === 'corner' ? solve.story : undefined} isSolve />,
          text: (
            <p>
              {type === 'corner' ? t(isOdd ? 'solves.oddCorners' : 'solves.evenCorners', { last }) : t(isOdd ? 'solves.oddEdges' : 'solves.evenEdges', { last })}
            </p>
          ),
        }
      }
      case 'solving':
        return {
          picture: <TallPair state={step.after} step={step} />,
          text: <SolvingText steps={steps} index={index} />,
        }
    }
  }
  const shown = content()

  const move = (text: string, next: number, look: string) => {
    const isEnd = next < 0
    return (
      <button
        ref={next > index ? nextButton : undefined}
        type="button"
        aria-disabled={isEnd}
        onClick={() => !isEnd && goTo(next)}
        className={isEnd ? `${secondaryButton} cursor-default text-muted` : look}
      >
        {text}
      </button>
    )
  }

  return (
    // As high as the screen, so that the buttons stay in one place and the picture takes what is left.
    <div className="flex min-h-dvh md:min-h-[min(100dvh,820px)] flex-col [&>main]:flex-1 [&>main]:gap-2 [&>main]:pt-0 [&>main]:pb-0">
      <Page
        title={t('solves.solve', { number, name: t(`solves.names.${`${number}` as SolveNumber}`) })}
        back={SOLVES_PATH}
        actions={
          index > 0 && (
            <button type="button" onClick={startAgain} className="min-h-11 shrink-0 rounded-chip px-2 text-sm font-semibold text-accent-text">
              {t('solves.startAgain')}
            </button>
          )
        }
      >
        <div role="group" aria-label={t('solves.partsLabel')} className="-mx-3.5 grid auto-cols-fr grid-flow-col gap-1">
          {PARTS.filter((part) => steps.some((other) => other.part === part)).map((part) => {
            const isPast = PARTS.indexOf(part) <= PARTS.indexOf(step.part)
            return (
              <button
                key={part}
                type="button"
                aria-current={part === step.part ? 'step' : undefined}
                onClick={() => goTo(steps.findIndex((other) => other.part === part))}
                className={`min-h-11 border-t-4 text-[11px] leading-[14px] font-semibold ${isPast ? 'border-accent-strong' : 'border-surface-2'} ${part === step.part ? '' : 'text-muted'}`}
              >
                {t(`solves.parts.${part}`)}
              </button>
            )
          })}
        </div>
        {isHelpOpen && step.kind === 'solving' ? (
          <Help step={step} onStartAgain={startAgain} />
        ) : (
          <>
            {'picture' in shown ? (
              <div className="relative min-h-45 flex-1">
                <div className="absolute inset-0 [&_svg]:h-full">{shown.picture}</div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-center gap-2">{shown.words}</div>
            )}
            <div aria-live="polite" className="mx-auto flex max-w-prose flex-col gap-1 text-center text-[15px] leading-[21px]">
              {shown.text}
            </div>
            <div className="flex min-h-11 flex-wrap justify-center gap-x-6">
              {step.kind === 'solving' && (
                <button ref={helpButton} type="button" onClick={() => setHelpOpen(true)} className={`${textLink} text-sm`}>
                  {t('solves.different')}
                </button>
              )}
              {isLast && (
                <Link to={SOLVES_PATH} className={`${textLink} text-sm`}>
                  {t('solves.allSolves')}
                </Link>
              )}
            </div>
          </>
        )}
        <div className="sticky bottom-0 -mx-5 flex gap-2.5 bg-bg px-5 pt-1 pb-[calc(12px+env(safe-area-inset-bottom))] *:flex-1">
          {isHelpOpen ? (
            <button
              type="button"
              onClick={() => {
                setHelpOpen(false)
                requestAnimationFrame(() => helpButton.current?.focus())
              }}
              className={primaryButton}
            >
              {t('solves.rightAgain')}
            </button>
          ) : (
            <>
              {move(t('algPicture.back'), index - 1, secondaryButton)}
              {isLast ? (
                <Link
                  ref={focusOnMount}
                  to={number < SOLVES.length ? `${SOLVES_PATH}/${number + 1}` : nextStep.to}
                  onClick={(event) => {
                    let isMeant = false
                    guard(() => (isMeant = true))(event)
                    if (!isMeant) event.preventDefault()
                    else if (number === SOLVES.length) nextStep.pass()
                  }}
                  className={`${primaryButton} text-center`}
                >
                  {number < SOLVES.length ? t('solves.nextSolve', { number: number + 1 }) : nextStep.label}
                </Link>
              ) : (
                move(t('algPicture.next'), index + 1, primaryButton)
              )}
            </>
          )}
        </div>
      </Page>
    </div>
  )
}
