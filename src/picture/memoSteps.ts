// How a memo is traced on a scrambled cube, one letter at a time.
import { letterOfSticker, letterTable, methodOf, stickerOfLetter, type CubeState, type MethodId, type PieceType } from '../cube'
import { faceOfIndex, pieceStickers } from '../cube/geometry.ts'

export type MemoStep = {
  /**
   * `next`: the sticker at `at` belongs at `to`. `back`: the same, and the cycle began on that piece. `buffer`: the
   * piece of the buffer turns up. `start`: a new cycle at `at`. `closing`: the helper is added to an odd center memo.
   */
  kind: 'next' | 'back' | 'buffer' | 'start' | 'closing'
  /** The place to look at. */
  at: number
  /** Where the sticker there belongs. Not for `start` and `closing`. */
  to?: number
  /** Where the current cycle began, if not at the buffer. */
  start?: number
  /** The letters so far, with the one that this step adds. */
  memo: string
  /** Of centers: the places of the same colour that are done already, which the rule passes over. */
  done: readonly number[]
}

export const isCenter = (type: PieceType) => type === 'xcenter' || type === 'tcenter'

/**
 * The steps to trace `memo` on a cube, from the buffer of the method. The cube gives every letter; only where new cycles
 * start is read from the memo. Throws if the memo is not one of this cube. Spaces are ignored.
 */
export function memoSteps({ n, stickers }: CubeState, type: PieceType, method: MethodId, memo: string): MemoStep[] {
  const { buffer: bufferLetter, helper } = methodOf(type, method)
  const buffer = stickerOfLetter(n, type, bufferLetter)
  const letters = memo.replaceAll(' ', '')
  /** What is where after the targets so far: the piece in the buffer changes places with the one at the target. */
  const now = stickers.slice()
  const fits = (home: number, place: number) => (isCenter(type) ? faceOfIndex(n, home) === faceOfIndex(n, place) : home === place)
  const others = letterTable(n, type).filter((place) => !pieceStickers(n, buffer).includes(place))
  const firstWrong = () => others.find((place) => !fits(now[place], place))

  const steps: MemoStep[] = []
  let written = ''
  const wrongMemo = () => new Error(`${memo} is not a memo of this cube`)
  const add = (step: Omit<MemoStep, 'memo' | 'done'>, done: readonly number[] = []) => steps.push({ ...step, memo: written, done })
  const goTo = (place: number) => {
    written += letterOfSticker(n, place)!.letter
    if (!letters.startsWith(written)) throw wrongMemo()
    const target = pieceStickers(n, place)
    pieceStickers(n, buffer).forEach((side, index) => {
      ;[now[side], now[target[index]]] = [now[target[index]], now[side]]
    })
  }

  const traceCycle = (start?: number) => {
    let at = start ?? buffer
    for (;;) {
      const home = now[buffer]
      const ofColour = isCenter(type) ? others.filter((place) => fits(home, place)) : []
      const done = ofColour.filter((place) => fits(now[place], place))
      // A center goes to the first place that needs its colour, and to the buffer if there is none.
      const to = isCenter(type) ? (ofColour.find((place) => !done.includes(place)) ?? buffer) : home
      if (pieceStickers(n, buffer).includes(to)) {
        add({ kind: 'buffer', at, to, start }, done)
        return
      }
      goTo(to)
      const isBack = start !== undefined && pieceStickers(n, start).includes(to)
      add({ kind: isBack ? 'back' : 'next', at, to, start }, done)
      if (isBack) return
      at = to
    }
  }

  traceCycle()
  for (let wrong = firstWrong(); wrong !== undefined; wrong = firstWrong()) {
    const letter = letters[written.length]
    if (!letter) throw wrongMemo()
    const start = stickerOfLetter(n, type, letter)
    if (!others.includes(start) || fits(now[start], start) || (isCenter(type) && start !== wrong)) throw wrongMemo()
    goTo(start)
    add({ kind: 'start', at: start, start })
    traceCycle(start)
  }
  if (isCenter(type) && written.length % 2 === 1) {
    const at = stickerOfLetter(n, type, helper!)
    written += helper
    add({ kind: 'closing', at })
  }
  if (written !== letters) throw wrongMemo()
  return steps
}
