import { expect, test } from 'vitest'
import { pieceStickers } from '../cube/geometry'
import { applyMoves, invert, isSolved, letterAt, letterTable, METHODS, PIECE_TYPES, parseMoves, permutesExactly, solvedCube, SPEFFZ, stickerName, type CubeSize, type CubeState, type Cycle } from '../cube'
import { checkAlg, defaultAlg, findCaseSet, letterToSolve, memoMoves, wholeAlg } from './cases'
import { R2_PARITY } from './r2'
import { searchR2Setups } from './r2Search'
import { traceWings } from './r2Trace'

const r2 = findCaseSet('wing', 'r2')!
const targets = Object.keys(r2.cases)
const SIZES = [4, 5] as const
const wings = (...cycles: string[]): Cycle[] => cycles.map((letters) => ({ type: 'wing', letters: [...letters] }))

/** Centers and everything else solved, the wings in a random order, the same on every run: wings come after the centers. */
function scrambleWings(n: CubeSize, seed: number): CubeState {
  let state = seed
  const random = (count: number) => {
    state = (state * 1103515245 + 12345) % 2 ** 31
    return state % count
  }
  const places = [...letterTable(n, 'wing')]
  const order = places.slice()
  for (let i = order.length - 1; i > 0; i--) {
    const j = random(i + 1)
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  // Every order of the wings can be reached: the piece of `order[i]` goes to `places[i]`, both stickers.
  const stickers = solvedCube(n).stickers.slice()
  places.forEach((place, i) => pieceStickers(n, place).forEach((sticker, side) => (stickers[sticker] = pieceStickers(n, order[i])[side])))
  return { n, stickers }
}

test('buffer DFr, helper UBr, the r-slice specials UFr and DBr', () => {
  expect(METHODS.wing).toEqual([{ id: 'r2', buffer: 'U', helper: 'A' }])
  expect([...'UAIS'].map((letter) => stickerName(4, 'wing', letter))).toEqual(['DFr', 'UBr', 'FUr', 'BDr'])
  // On a 5x5 the buffer is the wing next to the DF midge on the R side.
  expect(stickerName(5, 'wing', 'U')).toBe('DFr')
  expect([r2.size, ...(r2.alsoSizes ?? [])]).toEqual([4, 5])
  expect(targets.join('')).toBe(SPEFFZ.replace('U', ''))
  expect(defaultAlg(r2, 'A').text).toBe('')
})

test('every target has an alg that is right on 4x4 and 5x5 once the r slice is turned back', () => {
  for (const letter of targets) {
    const { text, isSetup } = defaultAlg(r2, letter)
    expect(isSetup, letter).toBe(!'IS'.includes(letter))
    expect(checkAlg(r2, letter, text), letter).toEqual({ alg: { text, isSetup } })
  }
})

test('setups never turn the r slice and have at most six moves', () => {
  for (const letter of targets) {
    if ('IS'.includes(letter)) continue
    const moves = parseMoves(r2.cases[letter], 4)
    expect(moves.length, letter).toBeLessThanOrEqual(6)
    expect(moves.every(({ family }) => !['r', 'Rw', 'M', 'x'].includes(family)), letter).toBe(true)
  }
})

test('the setups up to four moves are the shortest that the search finds', () => {
  const found = searchR2Setups(4)
  const short = Object.fromEntries(
    targets.filter((letter) => !'IS'.includes(letter) && letter !== 'A' && parseMoves(r2.cases[letter], 4).length <= 4).map((letter) => [letter, r2.cases[letter]]),
  )
  expect(found).toEqual(short)
  // The others need five moves, and K six: the search up to four moves finds none for them.
  for (const letter of 'CKQW') expect(found[letter], letter).toBeUndefined()
  // A few seconds alone, more next to the other test files.
}, 60_000)

test('K is l\' and the setup of C', () => {
  expect(r2.cases.K).toBe(`l' ${r2.cases.C}`)
  for (const n of SIZES) expect(letterAt(applyMoves(solvedCube(n), parseMoves("l'", n)), 'wing', 'C')).toBe('K')
})

test('all 23 x 22 ordered pairs make exactly their cycle on 4x4 and 5x5, with I and S swapped as second targets', () => {
  let pairs = 0
  for (const n of SIZES)
    for (const first of targets)
      for (const second of targets) {
        if (first === second) continue
        const moves = memoMoves(r2, first + second, undefined, n)
        expect(permutesExactly(n, moves, wings(`U${first}${second}`)), `${n} ${first}${second}`).toBe(true)
        pairs++
      }
  expect(pairs).toBe(2 * 23 * 22)
})

test('every pair leaves the +-centers and x-centers solved by colour, as the center lessons say', () => {
  for (const n of SIZES)
    for (const first of targets)
      for (const second of targets) {
        if (first === second) continue
        const state = applyMoves(solvedCube(n), memoMoves(r2, first + second, undefined, n))
        for (const type of PIECE_TYPES[n].filter((type) => type === 'xcenter' || type === 'tcenter'))
          expect(isSolved(state, type), `${n} ${type} ${first}${second}`).toBe(true)
      }
})

test('without the other letter, I and S go wrong in the second place, and right in the first', () => {
  for (const n of SIZES)
    for (const letter of 'IS') {
      const moves = ['B', letter].flatMap((target) => wholeAlg(r2, defaultAlg(r2, target), n))
      expect(permutesExactly(n, moves, wings(`UB${letter}`), { centersByColour: true }), `${n} ${letter}`).toBe(false)
      expect(letterToSolve(r2, letter, 1)).toBe(letter === 'I' ? 'S' : 'I')
      expect(letterToSolve(r2, letter, 0)).toBe(letter)
    }
})

test('the alg of S is the alg of I backwards', () => {
  for (const n of SIZES) {
    const i = parseMoves(r2.cases.I, n)
    expect(permutesExactly(n, [...i, ...parseMoves(r2.cases.S, n)], [])).toBe(true)
    expect(parseMoves(r2.cases.S, n)).toEqual(invert(i))
  }
})

test('parity: after an r2, the alg swaps DFr and UBr and leaves the rest solved, centers by colour', () => {
  for (const n of SIZES) {
    const after = parseMoves(`r2 ${R2_PARITY}`, n)
    expect(permutesExactly(n, after, wings('UA'), { centersByColour: true }), `${n}`).toBe(true)
    // By piece, it moves only white centers of the U face.
    expect(permutesExactly(n, after, wings('UA')), `${n}`).toBe(false)
    const state = applyMoves(solvedCube(n), after)
    for (const type of PIECE_TYPES[n]) if (type !== 'wing') expect(isSolved(state, type), `${n} ${type}`).toBe(true)
    // On a 5x5, the midges are not moved at all.
    if (n === 5) expect(isSolved(state, 'edge', { centersByColour: false })).toBe(true)
  }
  expect(r2.parity).toBe(R2_PARITY)
})

test('a single target and the parity alg solve a swap of the buffer and that target', () => {
  for (const n of SIZES)
    for (const letter of targets) {
      // The scramble: the buffer and the target have changed places, as a 2-cycle.
      const memoState = applyMoves(solvedCube(n), invert([...memoMoves(r2, letter, undefined, n), ...parseMoves(R2_PARITY, n)]))
      expect(traceWings(memoState), `${n} ${letter}`).toBe(letter)
      const solved = applyMoves(memoState, [...memoMoves(r2, letter, undefined, n), ...parseMoves(R2_PARITY, n)])
      expect(isSolved(solved, undefined, { centersByColour: false }), `${n} ${letter}`).toBe(true)
    }
})

test('traced from the buffer, every wing order ends solved, the parity alg after an odd memo', () => {
  let odd = 0
  for (const n of SIZES)
    for (let seed = 1; seed <= 30; seed++) {
      const scrambled = scrambleWings(n, seed)
      const memo = traceWings(scrambled)
      const isOdd = memo.length % 2 === 1
      if (isOdd) odd++
      const solved = applyMoves(scrambled, [...memoMoves(r2, memo, undefined, n), ...(isOdd ? parseMoves(R2_PARITY, n) : [])])
      expect(isSolved(solved), `${n} ${seed} ${memo}`).toBe(true)
      // Only the parity alg moves white centers among themselves: corners, wings and midges are exactly home.
      for (const type of PIECE_TYPES[n].filter((type) => !type.endsWith('center'))) expect(isSolved(solved, type, { centersByColour: false }), `${n} ${seed} ${type}`).toBe(true)
    }
  // Both cases are covered.
  expect(odd).toBeGreaterThan(5)
  expect(odd).toBeLessThan(55)
})

test('own algs: setups, whole algs, and what does not fit the method', () => {
  expect(checkAlg(r2, 'J', "2U 2U' U R U'")).toEqual({ alg: { text: "u u' U R U'", isSetup: true } })
  expect(checkAlg(r2, 'J', "U R U' r2 U R' U'")).toMatchObject({ alg: { isSetup: false } })
  expect(checkAlg(r2, 'A', 'r2')).toEqual({ alg: { text: 'r2', isSetup: false } })
  // Turns the r slice in the setup.
  expect(checkAlg(r2, 'J', "r U R U'")).toEqual({ error: 'wrong' })
  // On 4x4, 3L is the r slice; on 5x5 it is the middle slice, so this works only on 4x4.
  const fourOnly = "U R U' 3L2"
  expect(permutesExactly(4, [...parseMoves(fourOnly, 4), ...parseMoves("U R' U' r2", 4)], wings('UJA'))).toBe(true)
  expect(checkAlg(r2, 'J', `${fourOnly} U R' U'`)).toEqual({ error: 'wrong' })
})
