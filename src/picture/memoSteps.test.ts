// @vitest-environment node
import { expect, test } from 'vitest'
import { applyMoves, letterAt, letterTable, methodOf, parseMoves, pieceStatus, solvedCube, SPEFFZ, stickerOfLetter, type CubeSize, type CubeState, type MethodId, type PieceType } from '../cube'
import { faceOfIndex, pieceStickers } from '../cube/geometry'
import { traceWings } from '../methods/r2Trace'
import { traceCenters } from '../methods/u2Trace'
import { memoSteps } from './memoSteps'

const scrambled = (n: CubeSize, alg: string) => applyMoves(solvedCube(n), parseMoves(alg, n))
/** Every step in short: where from, where to, its kind, and the memo after it. */
const short = (state: CubeState, type: PieceType, method: MethodId, memo: string) => {
  const letter = (place: number) => SPEFFZ[letterTable(state.n, type).indexOf(place)]
  return memoSteps(state, type, method, memo).map(({ kind, at, to, memo: written }) => `${letter(at)}${to === undefined ? '' : letter(to)} ${kind} ${written}`)
}

/** The same moves every time, with inner slices on big cubes. */
const randomScrambles = (n: CubeSize, count: number) => {
  let seed = 7
  const random = (below: number) => {
    seed = (seed * 48271) % 2147483647
    return seed % below
  }
  const families = n === 3 ? 'RLUDFB' : 'RLUDFBrludfb'
  return Array.from({ length: count }, () =>
    scrambled(n, Array.from({ length: 30 }, () => `${families[random(families.length)]}${['', '2', "'"][random(3)]}`).join(' ')),
  )
}

test('a flipped edge is two letters, and only its own two', () => {
  // Flips UF and UL.
  const state = scrambled(3, "[F E F2 E2 F, U']")
  expect(['C', 'D'].map((letter) => pieceStatus(state, 'edge', letter))).toEqual(['flipped', 'flipped'])
  expect(short(state, 'edge', '3style', 'DE')).toEqual(['CI buffer ', 'D start D', 'DE back DE'])
  expect(short(state, 'edge', '3style', 'ED')).toEqual(['CI buffer ', 'E start E', 'ED back ED'])
  // From UR, which is solved.
  expect(short(state, 'edge', 'op', 'CI ED')).toEqual(['BB buffer ', 'C start C', 'CI back CI', 'E start CIE', 'ED back CIED'])
})

test('a new cycle ends on any sticker of the place where it began', () => {
  const ends = randomScrambles(3, 40).flatMap((state) => {
    // Break into the first wrong corner.
    const { memo, breaks } = traceAll(state, 'corner', 'op')
    const steps = memoSteps(state, 'corner', 'op', memo)
    expect(steps.filter(({ kind }) => kind === 'start')).toHaveLength(breaks)
    return steps.flatMap(({ kind, to, start }) => (kind === 'back' ? [to === start] : []))
  })
  expect(ends).toContain(true)
  expect(ends).toContain(false)
})

/** Tracing with letters only, breaking into the first wrong place. */
function traceAll(state: CubeState, type: PieceType, method: MethodId) {
  const { buffer } = methodOf(type, method)
  const piece = (letter: string) => pieceStickers(state.n, stickerOfLetter(state.n, type, letter)).join()
  const isSame = (a: string, b: string) => piece(a).split(',').sort().join() === piece(b).split(',').sort().join()
  let memo = ''
  let breaks = 0
  for (let at = letterAt(state, type, buffer); !isSame(at, buffer); at = letterAt(state, type, at)) memo += at
  for (;;) {
    const start = [...SPEFFZ].find((letter) => letterAt(state, type, letter) !== letter && ![buffer, ...memo].some((seen) => isSame(seen, letter)))
    if (!start) return { memo, breaks }
    breaks++
    memo += start
    let at = letterAt(state, type, start)
    for (; !isSame(at, start); at = letterAt(state, type, at)) memo += at
    memo += at
  }
}

test.each([['edge', 'op'], ['edge', 'm2'], ['edge', '3style'], ['corner', 'op'], ['corner', 'orozco'], ['corner', '3style']] as const)(
  'random scrambles, traced letter by letter: %s %s', (type, method) => {
    for (const state of [solvedCube(3), ...randomScrambles(3, 40)]) {
      const { memo } = traceAll(state, type, method)
      const steps = memoSteps(state, type, method, memo)
      expect(steps.at(-1)!.memo).toBe(memo)
      for (const { at, to } of steps) if (to !== undefined) expect(state.stickers[at]).toBe(to)
    }
  },
)

test('wings and centers, as their lessons trace them', () => {
  let closings = 0
  for (const n of [4, 5] as const) {
    for (const state of [solvedCube(n), ...randomScrambles(n, 25)]) {
      const wings = traceWings(state)
      const steps = memoSteps(state, 'wing', 'r2', wings)
      expect(steps.at(-1)!.memo).toBe(wings)
      for (const { at, to } of steps) if (to !== undefined) expect(state.stickers[at]).toBe(to)

      for (const type of n === 5 ? (['xcenter', 'tcenter'] as const) : (['xcenter'] as const)) {
        const memo = traceCenters(state, type)
        const centers = memoSteps(state, type, 'u2', memo)
        expect(centers.at(-1)!.memo).toBe(memo)
        closings += centers.filter(({ kind }) => kind === 'closing').length
        for (const { at, to } of centers) if (to !== undefined) expect(faceOfIndex(n, state.stickers[at])).toBe(faceOfIndex(n, to))
      }
    }
  }
  expect(closings).toBeGreaterThan(0)
})

test('an odd center memo gets the helper in a step of its own', () => {
  const odd = randomScrambles(4, 25).find((state) => memoSteps(state, 'xcenter', 'u2', traceCenters(state, 'xcenter')).at(-1)!.kind === 'closing')!
  const memo = traceCenters(odd, 'xcenter')
  const steps = memoSteps(odd, 'xcenter', 'u2', memo)
  expect(steps.at(-1)).toMatchObject({ kind: 'closing', at: stickerOfLetter(4, 'xcenter', 'C'), memo })
  expect(steps.at(-1)!.to).toBeUndefined()
  expect(steps.at(-2)!.memo).toBe(memo.slice(0, -1))
})

test('a memo of another cube is refused', () => {
  const state = scrambled(3, "[F E F2 E2 F, U']")
  for (const memo of ['', 'D', 'DD', 'DEA', 'DEAA', 'AD', 'CI', 'DECI']) expect(() => memoSteps(state, 'edge', '3style', memo), memo).toThrow('is not a memo')
  // Centers start a new cycle at the first wrong place, not at any.
  const centers = scrambled(4, "r' b' r")
  expect(() => memoSteps(centers, 'xcenter', 'u2', 'EXNHKOTH')).not.toThrow()
  expect(() => memoSteps(centers, 'xcenter', 'u2', 'EXNKOTHK')).toThrow('is not a memo')
})
