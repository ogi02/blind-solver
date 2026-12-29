// One letter of a solve, or the parity alg: the cube after it, its moves and what they did.
import { useTranslation } from 'react-i18next'
import { formatAlg, isSolved, stickerOfLetter, type CubeState } from '../cube'
import { pieceStickers } from '../cube/geometry.ts'
import { Alg } from '../learn/Blocks.tsx'
import type { OpStep } from '../methods/opSolve.ts'
import { useHoldText } from '../picture/colours.ts'
import { Cube3D, FlatCube, type StickerLook } from '../picture/CubePicture.tsx'
import { usePlaceNames } from '../picture/usePlaceNames.ts'
import { outcome, swapName, type SolvingStep, type SolveStep } from './steps.ts'

/** The 3D cube with the flat cube below it, as large as the space allows. The piece of the letter is marked. */
export function TallPair({ state, step, label }: { state: CubeState; step?: SolvingStep; label?: string }) {
  const { letterAt } = usePlaceNames(3)
  const place = step && step.op.kind !== 'parity' ? stickerOfLetter(3, step.op.kind, step.op.letter) : undefined
  const piece = place === undefined ? [] : pieceStickers(3, place)
  const look = (at: number): StickerLook => ({ outline: piece.includes(at), letter: at === place ? letterAt(at) : undefined })
  return (
    <div className="grid h-full grid-rows-[minmax(0,6fr)_minmax(0,5fr)] gap-1">
      <Cube3D state={state} look={look} label={label} />
      <FlatCube state={state} look={look} />
    </div>
  )
}

/** At the start: the scramble, and how to hold the cube. */
export function ScrambleText({ scramble }: { scramble: string }) {
  const { t } = useTranslation()
  const hold = useHoldText()
  return (
    <>
      <p className="text-[17px] leading-6"><Alg className="font-semibold">{scramble}</Alg></p>
      <p>{hold} {t('solves.compare')}</p>
    </>
  )
}

/** Setup, the name of the swap alg, and the setup undone. */
export function OpMoves({ op }: { op: OpStep }) {
  if (op.kind === 'parity') return <Alg className="font-bold">{formatAlg(op.swap, 3)}</Alg>
  return (
    <span className="inline-flex flex-wrap justify-center gap-x-3 font-bold">
      {op.setup.length > 0 && <Alg>{formatAlg(op.setup, 3)}</Alg>}
      <span lang="en" className="text-accent-text">{swapName(op)}</span>
      {op.undo.length > 0 && <Alg>{formatAlg(op.undo, 3)}</Alg>}
    </span>
  )
}

export function SolvingText({ steps, index }: { steps: readonly SolveStep[]; index: number }) {
  const { t } = useTranslation()
  const { nameOf, pieceOf } = usePlaceNames(3)
  const step = steps[index]
  if (step.kind !== 'solving') return null
  const { op, part, letter: number } = step
  if (op.kind === 'parity') {
    return (
      <>
        <p className="text-[17px] leading-6"><OpMoves op={op} /></p>
        <p>{t('solves.parity')}</p>
      </>
    )
  }

  const isEdge = op.kind === 'edge'
  const { place, result, again, next, isAllSolved, isSwapped } = outcome(steps, index)
  const count = steps.filter((other) => other.part === part).length
  const name = nameOf(place)
  const whatHappened = () => {
    if (result === 'solved') return t('solves.solvedPlace', { place: name })
    if (result === 'turned') return t(isEdge ? 'solves.flipped' : 'solves.twisted', { piece: pieceOf(place), again: nameOf(again!) })
    return again === place ? t('solves.newCycle', { place: name }) : t('solves.newCycleOther', { place: name, again: nameOf(again!) })
  }
  const inBuffer = () => {
    // The text about a flipped or twisted piece says it already.
    if (result === 'turned') return []
    if (isAllSolved) return [t(isSolved(step.after) ? 'solves.allSolved' : 'solves.allEdges')]
    return [next === undefined ? t('solves.bufferBack') : t('solves.nextPiece', { place: nameOf(next) })]
  }
  const swapped = () => {
    if (!isEdge) return t('solves.swappedEdges')
    return t(isAllSolved ? 'solves.swappedLast' : 'solves.swappedCorners')
  }
  return (
    <>
      <p className="text-[13px] text-muted">{t(isEdge ? 'solves.edge' : 'solves.corner', { number, count, place: name })}</p>
      <p className="text-lg leading-6"><OpMoves op={op} /></p>
      <p aria-hidden="true" className="text-[11px] leading-4 text-muted"><Alg>{formatAlg(op.swap, 3)}</Alg></p>
      <p>{[whatHappened(), ...inBuffer(), ...(isSwapped ? [swapped()] : [])].join(' ')}</p>
    </>
  )
}
