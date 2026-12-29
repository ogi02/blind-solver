// The scramble of "Memorizing" in the lessons on OP, solved letter by letter with a picture after each (#132). Not an example
// solve: nothing about it is stored. The step is in the address too, for a reload.
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams, useSearchParams } from 'react-router'
import { firstSolve } from '../learn/lesson.ts'
import { LESSON_TYPES, pathOf, type LessonStep } from '../learn/path.ts'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { useOrigin } from '../shell/origin.ts'
import { scrambledCube } from './solves.ts'
import { SolveScreen } from './SolveScreen.tsx'
import { ScrambleText, SolvingText, TallPair } from './SolvingStep.tsx'
import { solveSteps } from './steps.ts'

export function ComparePage() {
  const { step } = useParams()
  return step === 'corners' || step === 'edges' ? <Compare key={step} step={step} /> : <NotFoundPage />
}

function Compare({ step: lesson }: { step: LessonStep }) {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { from, isBefore } = useOrigin()
  const { solve, steps } = useMemo(() => {
    const solve = firstSolve(LESSON_TYPES[lesson])
    return { solve, steps: solveSteps(solve, false) }
  }, [lesson])
  // Not read from the address all the time, which follows a moment later: quick taps would be lost.
  const [index, setIndex] = useState(() => {
    const asked = Number(params.get('letter'))
    return steps[asked] ? asked : 0
  })
  const goTo = (next: number) => {
    setIndex(next)
    setParams(next > 0 ? { letter: `${next}` } : {}, { replace: true, preventScrollReset: true, state: { from, isBefore } })
  }
  const step = steps[index]
  const back = { to: from ?? `${pathOf(lesson)}?chapter=tracing`, inHistory: isBefore }
  return (
    <SolveScreen
      title={t('solves.compareLetters')}
      back={back}
      steps={steps}
      index={index}
      onStep={goTo}
      content={
        step.kind === 'solving'
          ? { picture: <TallPair state={step.after} step={step} />, text: <SolvingText steps={steps} index={index} /> }
          : { picture: <TallPair state={scrambledCube(solve)} label={t('solves.scrambled')} />, text: <ScrambleText scramble={solve.scramble} /> }
      }
      wayOn={{ ...back, label: t('solves.backToLesson') }}
    />
  )
}
