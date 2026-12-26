// Two ways to show the steps of something: one at a time, and all of them as still pictures.
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { secondaryButton } from '../components/controls.tsx'
import type { CubeState } from '../cube'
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
    <div className="flex flex-col gap-1">
      {/* A mark on a corner of the cube stands out a little. */}
      <div className="mx-auto w-full max-w-60 *:overflow-visible">
        <Cube3D state={state} look={look} label={label}>
          <CubeArrows n={n} arrows={arrows} marks={marks} />
        </Cube3D>
      </div>
      <div className="mx-auto w-full max-w-80">
        <FlatCube state={state} look={look}>
          <FlatArrows n={n} arrows={arrows} marks={marks} />
        </FlatCube>
      </div>
    </div>
  )
}

export type StepView = { picture: ReactNode; text: ReactNode }

/** One step at a time, with Back and Next. The buttons stay where they are, and keep the focus at both ends. */
export function StepByStep({ steps, label }: { steps: readonly StepView[]; label: string }) {
  const { t } = useTranslation()
  const [chosen, setIndex] = useState(0)
  // The steps can change to fewer ones while they are shown.
  const index = Math.min(chosen, steps.length - 1)
  const button = (text: string, next: number) => {
    const isEnd = next < 0 || next >= steps.length
    return (
      <button type="button" aria-disabled={isEnd} onClick={() => !isEnd && setIndex(next)} className={`${secondaryButton} flex-1 ${isEnd ? 'cursor-default text-muted' : ''}`}>
        {text}
      </button>
    )
  }
  const { picture, text } = steps[index]
  return (
    <div role="group" aria-label={label} className="mx-auto flex w-full max-w-sm flex-col gap-3">
      {picture}
      <div className="flex gap-2.5">
        {button(t('algPicture.back'), index - 1)}
        {button(t('algPicture.next'), index + 1)}
      </div>
      <div aria-live="polite" className="flex flex-col gap-1 text-center text-[15px]">
        <p className="text-[13px] text-muted">{t('algPicture.count', { number: index + 1, count: steps.length })}</p>
        {text}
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
