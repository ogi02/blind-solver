// Two ways to show the steps of something: one at a time, and all of them as still pictures.
import { useEffect, useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { secondaryButton } from '../components/controls.tsx'
import { useKeys } from '../components/keys.ts'
import type { CubeState } from '../cube'
import { usePlaceState } from '../shell/usePlace.ts'
import { CubeArrows, FlatArrows } from './Arrows.tsx'
import type { ArrowEnds, Mark } from './algSteps.ts'
import { Cube3D, FlatCube, type StickerLook } from './CubePicture.tsx'

type CubePairProps = {
  state: CubeState
  look: (place: number, home: number) => StickerLook
  arrows?: readonly ArrowEnds[]
  marks?: readonly Mark[]
  /** For screen readers, if there is no text next to it that says the same. */
  label?: string
}

/** The 3D cube with the flat cube below it. */
export function CubePair({ state, look, arrows = [], marks, label }: CubePairProps) {
  const { n } = state
  return (
    <div className="flex min-h-0 flex-col gap-1">
      {/* A mark on a corner of the cube stands out a little. */}
      <div className="mx-auto flex min-h-0 w-full max-w-60 flex-col *:min-h-0 *:overflow-visible">
        <Cube3D state={state} look={look} label={label}>
          <CubeArrows n={n} arrows={arrows} marks={marks} />
        </Cube3D>
      </div>
      <div className="mx-auto flex min-h-0 w-full max-w-80 flex-col *:min-h-0">
        <FlatCube state={state} look={look}>
          <FlatArrows n={n} arrows={arrows} marks={marks} />
        </FlatCube>
      </div>
    </div>
  )
}

export type StepView = { picture: ReactNode; text: ReactNode }

/** The picture on the page that was last clicked or reached with Tab: the arrow keys are for that one. */
let chosenPicture: string | null = null

/**
 * One step at a time: picture, text, Back and Next. The buttons keep the focus at both ends, and stay where they are:
 * the space for the text fits the longest step. All of it fits between header and navigation, with a smaller picture if
 * needed. On very low screens the picture does not get smaller still, and the page scrolls. The arrow keys are Back and
 * Next too, for one picture of the page. Whoever comes back to the page finds the same step.
 */
export function StepByStep({ steps, label }: { steps: readonly StepView[]; label: string }) {
  const { t } = useTranslation()
  const [chosen, setIndex] = usePlaceState('step', 0)
  // The steps can change to fewer ones while they are shown.
  const index = Math.min(chosen, steps.length - 1)
  const id = useId()
  const choose = () => {
    chosenPicture = id
  }
  useEffect(
    () => () => {
      if (chosenPicture === id) chosenPicture = null
    },
    [id],
  )
  useKeys(
    {
      back: index > 0 ? () => setIndex(index - 1) : undefined,
      next: index < steps.length - 1 ? () => setIndex(index + 1) : undefined,
    },
    () => chosenPicture === id,
  )
  const button = (text: string, next: number) => {
    const isEnd = next < 0 || next >= steps.length
    return (
      <button type="button" aria-disabled={isEnd} onClick={() => !isEnd && setIndex(next)} className={`${secondaryButton} flex-1 ${isEnd ? 'cursor-default text-muted' : ''}`}>
        {text}
      </button>
    )
  }
  const textOf = (number: number) => (
    <>
      <p className="text-[13px] text-muted">{t('algPicture.count', { number: number + 1, count: steps.length })}</p>
      {steps[number].text}
    </>
  )
  const textClass = 'col-start-1 row-start-1 flex min-w-0 flex-col gap-1'
  return (
    <div role="group" aria-label={label} onClick={choose} onFocus={choose} className="mx-auto flex max-h-[max(34rem,calc(100svh-76px-var(--bottom-nav-height)-env(safe-area-inset-top)-env(safe-area-inset-bottom)))] w-full max-w-sm flex-col gap-3">
      <div className="flex min-h-0 flex-col *:min-h-0">{steps[index].picture}</div>
      <div className="grid shrink-0 text-center text-[15px]">
        <div aria-live="polite" className={textClass}>
          {textOf(index)}
        </div>
        {/* The other steps, unseen, only for the height. */}
        {steps.map((_, other) => other !== index && (
          <div key={other} aria-hidden="true" className={`${textClass} invisible`}>
            {textOf(other)}
          </div>
        ))}
      </div>
      <div className="flex shrink-0 gap-2.5">
        {button(t('algPicture.back'), index - 1)}
        {button(t('algPicture.next'), index + 1)}
      </div>
    </div>
  )
}

/** All steps at once, two next to each other. With `isWide`, below each other where there is little room. */
export function StillSteps({ steps, label, isWide }: { steps: readonly StepView[]; label: string; isWide?: boolean }) {
  return (
    <div role="group" aria-label={label} className="@container">
      <div className={`grid gap-x-3 gap-y-5 ${isWide ? '@md:grid-cols-2' : 'grid-cols-2'} ${steps.length > 2 ? '@2xl:grid-cols-4' : 'mx-auto max-w-lg'}`}>
        {steps.map(({ picture, text }, index) => (
          <figure key={index} className="flex min-w-0 flex-col gap-1.5">
            {picture}
            <figcaption className="flex flex-col gap-0.5 text-center text-[13px] leading-[19px]">{text}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}
