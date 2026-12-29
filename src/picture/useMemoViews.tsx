import { useTranslation } from 'react-i18next'
import { letterOfSticker, type CubeState, type MethodId, type PieceType } from '../cube'
import { faceOfIndex, pieceStickers } from '../cube/geometry.ts'
import { findCaseSet } from '../methods/cases.ts'
import { useUserSettings } from '../settings/store.ts'
import { FlatArrows } from './Arrows.tsx'
import { useColourWord } from './colours.ts'
import { FlatCube, type StickerLook } from './CubePicture.tsx'
import { AdjustedLabel, AdjustedMemo, Memo } from './Memo.tsx'
import { isCenter, memoSteps, type MemoStep } from './memoSteps.ts'
import type { StepView } from './Steps.tsx'
import { usePlaceNames } from './usePlaceNames.ts'

/** The memo has to be one of `state`, in Speffz letters. */
export type TracedMemo = { state: CubeState; type: PieceType; method: MethodId; memo: string }

/** The picture and the text of every step of tracing a memo on the flat scrambled cube. */
export function useMemoViews({ state, type, method, memo }: TracedMemo): StepView[] {
  const { t } = useTranslation()
  const [{ showAdjustedLetters }] = useUserSettings()
  const set = findCaseSet(type, method)
  const { n, stickers } = state
  const { letterAt, nameOf, pieceOf } = usePlaceNames(n)
  const colourWord = useColourWord()
  const colourOf = (home: number) => colourWord(faceOfIndex(n, home))

  /** In colour: the centers, and the piece to look at. `before` is the memo before this step. */
  const isInColour = ({ at }: MemoStep, before: string, place: number) => {
    if (pieceStickers(n, at).includes(place)) return true
    if (pieceStickers(n, place).length > 1) return false
    if (!isCenter(type)) return true
    // Only those of this type, and the middle one. Where the memo has been, there is another piece now.
    const own = letterOfSticker(n, place)
    return !own || (own.type === type && place !== steps[0].at && !before.includes(own.letter))
  }
  const lookOf = (step: MemoStep, before: string) => (place: number): StickerLook => {
    const { at, to, start, done } = step
    const isMarked = place === at || place === to
    return {
      grey: !isInColour(step, before, place),
      letter: isMarked || place === start || done.includes(place) ? letterAt(place) : undefined,
      outline: isMarked,
    }
  }

  const seen = ({ at }: MemoStep) => {
    const [colour, a, b] = pieceStickers(n, at).map((place) => colourOf(stickers[place]))
    return t(b ? 'memo.seesCorner' : a ? 'memo.seesEdge' : 'memo.seesCenter', { place: nameOf(at), colour, a, b })
  }
  const passedOver = ({ done }: MemoStep) => (done.length > 0 ? [t('memo.done', { letters: done.map(letterAt).join(', ') })] : [])

  const say = (step: MemoStep, index: number): string[] => {
    const { kind, at, to, start } = step
    switch (kind) {
      case 'start': {
        if (isCenter(type)) return [t('memo.startCenter', { place: nameOf(at) })]
        const isInPlace = pieceStickers(n, at).includes(stickers[at])
        if (!isInPlace) return [t('memo.start', { place: nameOf(at) })]
        return [t(type === 'corner' ? 'memo.startTwisted' : 'memo.startFlipped', { piece: pieceOf(at), place: nameOf(at) })]
      }
      case 'closing':
        return [t('memo.closing', { place: nameOf(at) })]
      default: {
        const intro = [...(index === 0 ? [t('memo.fromBuffer')] : []), seen(step), ...passedOver(step)]
        if (kind === 'buffer' && to === steps[0].at) return [...intro, t(isCenter(type) ? 'memo.bufferCenter' : 'memo.buffer')]
        const belongs = t(isCenter(type) ? 'memo.belongsCenter' : 'memo.belongs', { place: nameOf(to!) })
        if (kind === 'buffer') return [...intro, belongs, t('memo.bufferOther')]
        if (kind === 'next') return [...intro, belongs]
        if (to === start) return [...intro, belongs, t('memo.back')]
        // The two letters of a piece that is only flipped or twisted.
        if (at === start) return [...intro, belongs, t(type === 'corner' ? 'memo.backTwisted' : 'memo.backFlipped')]
        return [...intro, belongs, t('memo.backOther', { place: nameOf(start!) })]
      }
    }
  }

  const steps = memoSteps(state, type, method, memo)
  return steps.map((step, index) => {
    const { at, to } = step
    const before = steps[index - 1]?.memo ?? ''
    const isLast = index === steps.length - 1
    return {
      picture: (
        <FlatCube state={state} look={lookOf(step, before)} letterSize={28}>
          {to !== undefined && to !== at && <FlatArrows n={n} arrows={[{ from: at, to }]} />}
        </FlatCube>
      ),
      text: (
        <>
          <p className="text-lg font-bold text-accent-text">
            <span className="sr-only">{t('memo.memo')}: </span>
            <span lang="en" translate="no" className="font-mono">
              <Memo memo={step.memo} before={before.length} />
            </span>
          </p>
          {isLast && showAdjustedLetters && set?.secondTarget && (
            <div>
              <p className="text-[13px] text-muted">
                <AdjustedLabel type={type} />
              </p>
              <p lang="en" translate="no" className="font-mono text-lg font-bold">
                <AdjustedMemo memo={step.memo} set={set} />
              </p>
            </div>
          )}
          <p>{[...say(step, index), ...(isLast ? [t('memo.complete')] : [])].join(' ')}</p>
        </>
      ),
    }
  })
}
