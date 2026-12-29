import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { toDisplay } from '../cube'
import { db } from '../data/db.ts'
import { useStorageFailed } from '../data/live.ts'
import { textLink } from '../learn/LettersLink.tsx'
import { SOLVES_PATH } from '../learn/path.ts'
import { useNextStep } from '../learn/useNextStep.ts'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { PairWords } from '../pairs/PairWords.tsx'
import { FlatCube } from '../picture/CubePicture.tsx'
import { useMemoViews } from '../picture/useMemoViews.tsx'
import { usePlaceNames } from '../picture/usePlaceNames.ts'
import { useUserSettings } from '../settings/store.ts'
import { watchSaving } from '../shell/unsaved.ts'
import { usePlaceState } from '../shell/usePlace.ts'
import { finishSolve, progressOf, savePlace, useSolveRecords, type SolveProgress } from './progress.ts'
import { SOLVES, scrambledCube } from './solves.ts'
import type { SolveNumber } from './SolvesPage.tsx'
import { SolveScreen, type StepContent } from './SolveScreen.tsx'
import { ScrambleText, SolvingText, TallPair } from './SolvingStep.tsx'
import { findStep, PARTS, solvedPlaces, solveSteps, type Part } from './steps.ts'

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

  const solve = SOLVES[number - 1]
  const steps = useMemo(() => solveSteps(solve), [solve])
  const scrambled = useMemo(() => scrambledCube(solve), [solve])
  const views = {
    cornerMemo: useMemoViews({ state: scrambled, type: 'corner', method: 'op', memo: solve.corners }),
    edgeMemo: useMemoViews({ state: scrambled, type: 'edge', method: 'op', memo: solve.edges }),
  }

  const [chosen, setIndex] = usePlaceState('step', saved.isFinished || !saved.place ? 0 : findStep(steps, saved.place))
  const index = steps[chosen] ? chosen : 0
  const step = steps[index]
  const nextStep = useNextStep('solves')
  const goTo = (next: number) => {
    setIndex(next)
    if (next === steps.length - 1) watchSaving(finishSolve(db, number))
    // In the background, so without a word if it fails.
    else if (!saved.isFinished) savePlace(db, number, steps[next]).catch(() => {})
  }

  const memoOf = (part: Part) =>
    part === 'cornerMemo' ? ({ type: 'corner', memo: solve.corners } as const) : ({ type: 'edge', memo: solve.edges } as const)

  const content = (): StepContent => {
    switch (step.kind) {
      case 'scramble':
        return {
          picture: <TallPair state={scrambled} label={t('solves.scrambled')} />,
          text: (
            <>
              <ScrambleText scramble={solve.scramble} />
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
  const isLastSolve = number === SOLVES.length

  return (
    <SolveScreen
      title={t('solves.solve', { number, name: t(`solves.names.${`${number}` as SolveNumber}`) })}
      back={{ to: SOLVES_PATH }}
      steps={steps}
      index={index}
      onStep={goTo}
      content={content()}
      hasStartAgain
      parts={(show) => (
        <div role="group" aria-label={t('solves.partsLabel')} className="-mx-3.5 grid auto-cols-fr grid-flow-col gap-1">
          {PARTS.filter((part) => steps.some((other) => other.part === part)).map((part) => {
            const isPast = PARTS.indexOf(part) <= PARTS.indexOf(step.part)
            return (
              <button
                key={part}
                type="button"
                aria-current={part === step.part ? 'step' : undefined}
                onClick={() => show(steps.findIndex((other) => other.part === part))}
                className={`min-h-11 border-t-4 text-[11px] leading-[14px] font-semibold ${isPast ? 'border-accent-strong' : 'border-surface-2'} ${part === step.part ? '' : 'text-muted'}`}
              >
                {t(`solves.parts.${part}`)}
              </button>
            )
          })}
        </div>
      )}
      endLink={
        <Link to={SOLVES_PATH} className={`${textLink} text-sm`}>
          {t('solves.allSolves')}
        </Link>
      }
      wayOn={{
        to: isLastSolve ? nextStep.to : `${SOLVES_PATH}/${number + 1}`,
        label: isLastSolve ? nextStep.label : t('solves.nextSolve', { number: number + 1 }),
        onUse: isLastSolve ? nextStep.pass : undefined,
      }}
    />
  )
}
