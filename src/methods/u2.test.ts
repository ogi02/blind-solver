import { expect, test } from 'vitest'
import {
  applyMoves,
  invert,
  isSolved,
  letterTable,
  parseMoves,
  permutesExactly,
  solvedCube,
  SPEFFZ,
  stickerName,
  type CubeSize,
  type CubeState,
  type Cycle,
} from '../cube'
import { stickersOf } from '../cube/geometry'
import { checkAlg, defaultAlg, findCaseSet, letterToSolve, memoMoves, wholeAlg } from './cases'
import { searchU2Setups } from './u2Search'
import { traceXCenters } from './u2Trace'

const u2 = findCaseSet('xcenter', 'u2')!
const SIZES: readonly CubeSize[] = [4, 5]
const targets = Object.keys(u2.cases)
const xcenters = (...letters: string[]): Cycle[] => letters.map((cycle) => ({ type: 'xcenter', letters: [...cycle] }))
const uLayer = (n: CubeSize) => stickersOf(n).filter(({ piece }) => piece[1] === n - 1).map(({ index }) => index)

test('every target but the buffer has an alg that works on 4x4 and 5x5', () => {
  expect(targets.join('')).toBe(SPEFFZ.slice(1))
  expect(stickerName(4, 'xcenter', 'A')).toBe('Ubl')
  expect(['B', 'C', 'D'].map((letter) => stickerName(5, 'xcenter', letter))).toEqual(['Ubr', 'Ufr', 'Ufl'])
  for (const letter of targets) {
    const { text, isSetup } = defaultAlg(u2, letter)
    expect(isSetup, letter).toBe(!'BD'.includes(letter))
    expect(checkAlg(u2, letter, text), letter).toEqual({ alg: { text, isSetup } })
  }
  expect(defaultAlg(u2, 'C').text).toBe('')
})

test('a setup brings the target to Ufr and leaves the rest of the U layer alone', () => {
  for (const n of SIZES) {
    const helper = letterTable(n, 'xcenter')[2]
    for (const letter of targets) {
      if ('BCD'.includes(letter)) continue
      const { text } = defaultAlg(u2, letter)
      const moves = parseMoves(text, n)
      expect(moves.length, letter).toBeGreaterThanOrEqual(3)
      expect(moves.length, letter).toBeLessThanOrEqual(6)
      expect(moves.every(({ family }) => 'rlfbudRFD'.includes(family)), letter).toBe(true)
      const { stickers } = applyMoves(solvedCube(n), moves)
      expect(stickers[helper], `${n} ${letter}`).toBe(letterTable(n, 'xcenter')[SPEFFZ.indexOf(letter)])
      for (const position of uLayer(n)) if (position !== helper) expect(stickers[position], `${n} ${letter}`).toBe(position)
    }
  }
})

test('the setups are the shortest that the search finds, up to four moves', () => {
  const found = searchU2Setups(4)
  const short = Object.fromEntries(targets.filter((letter) => !'BCD'.includes(letter) && parseMoves(u2.cases[letter], 4).length <= 4).map((letter) => [letter, u2.cases[letter]]))
  expect(found).toEqual(short)
})

test('every two targets make exactly their cycle on 4x4 and 5x5, also B, D and C', () => {
  let pairs = 0
  for (const n of SIZES)
    for (const first of targets)
      for (const second of targets) {
        // The same place twice puts the piece there and takes it back.
        const cycles = first === second ? [] : xcenters(`A${first}${second}`)
        expect(permutesExactly(n, memoMoves(u2, first + second, undefined, n), cycles), `${n} ${first}${second}`).toBe(true)
        pairs++
      }
  expect(pairs).toBe(2 * 23 * 23)
})

test('without the other letter, B or D goes wrong in the second place', () => {
  for (const n of SIZES)
    for (const letter of 'BD') {
      const moves = ['E', letter].flatMap((target) => wholeAlg(u2, defaultAlg(u2, target), n))
      expect(permutesExactly(n, moves, xcenters(`AE${letter}`), { centersByColour: true }), letter).toBe(false)
      expect(letterToSolve(u2, letter, 1)).toBe(letter === 'B' ? 'D' : 'B')
      expect(letterToSolve(u2, letter, 0)).toBe(letter)
    }
})

test('a single target leaves the U layer half turned, and C as the last target turns it back', () => {
  for (const n of SIZES) {
    const corners = (state: CubeState) => isSolved(state, 'corner')
    const one = applyMoves(solvedCube(n), memoMoves(u2, 'F', undefined, n))
    expect(corners(one)).toBe(false)
    expect(corners(applyMoves(one, parseMoves('U2', n)))).toBe(true)
    expect(permutesExactly(n, memoMoves(u2, 'FC', undefined, n), xcenters('AFC'))).toBe(true)
    // The buffer holds a piece for F, and the piece at F is white: one target, then C, which only moves white centers.
    const swapped = solvedCube(n).stickers.slice()
    const [a, f] = [0, 5].map((index) => letterTable(n, 'xcenter')[index])
    ;[swapped[a], swapped[f]] = [swapped[f], swapped[a]]
    const solved = applyMoves({ n, stickers: swapped }, memoMoves(u2, 'FC', undefined, n))
    expect(isSolved(solved)).toBe(true)
    expect(isSolved(solved, undefined, { centersByColour: false })).toBe(false)
  }
})

/** Random moves on every layer, the same on every run. */
function scramble(n: CubeSize, seed: number) {
  const families = n === 4 ? ['U', 'D', 'R', 'L', 'F', 'B', 'Rw', 'Uw', 'Fw'] : ['U', 'D', 'R', 'L', 'F', 'B', 'Rw', 'Lw', 'Uw', 'Dw', 'Fw', 'Bw']
  let state = seed
  const random = (count: number) => {
    state = (state * 1103515245 + 12345) % 2 ** 31
    return state % count
  }
  return Array.from({ length: 40 }, () => `${families[random(families.length)]}${["", "'", '2'][random(3)]}`).join(' ')
}

test('traced by colour, every scramble ends with the x-centers solved and nothing else moved', () => {
  for (const n of SIZES)
    for (let seed = 1; seed <= 20; seed++) {
      const scrambled = applyMoves(solvedCube(n), parseMoves(scramble(n, seed), n))
      const memo = traceXCenters(scrambled)
      expect(memo.length % 2, memo).toBe(0)
      const solved = applyMoves(scrambled, memoMoves(u2, memo, undefined, n))
      expect(isSolved(solved, 'xcenter'), `${n} ${seed} ${memo}`).toBe(true)
      // Everything else is where the scramble left it.
      const others = stickersOf(n).filter(({ index }) => !letterTable(n, 'xcenter').includes(index))
      expect(others.every(({ index }) => solved.stickers[index] === scrambled.stickers[index]), `${n} ${seed}`).toBe(true)
    }
})

test('the parity alg of r2 wings leaves the x-centers solved by colour (#17)', () => {
  const parity = "r' U2 r U2 r' U2 x r U2 r U2 r U2 r2 U2 x' r' U2"
  for (const n of SIZES) {
    // After an odd number of r2 targets, the r slice is half turned.
    const state = applyMoves(solvedCube(n), parseMoves(`r2 ${parity}`, n))
    expect(isSolved(state, 'xcenter'), `${n}`).toBe(true)
    expect(isSolved(applyMoves(solvedCube(n), [...parseMoves(parity, n), ...invert(parseMoves(parity, n))]))).toBe(true)
  }
})

test('own algs: setups, whole algs, and algs that work only on 4x4', () => {
  expect(checkAlg(u2, 'E', "2R u 2R'")).toEqual({ alg: { text: "r u r'", isSetup: true } })
  expect(checkAlg(u2, 'E', "[r u r': U2]")).toMatchObject({ alg: { isSetup: false } })
  expect(checkAlg(u2, 'C', 'U2')).toEqual({ alg: { text: 'U2', isSetup: false } })
  // Moves the rest of the U layer.
  expect(checkAlg(u2, 'E', "U r u r'")).toEqual({ error: 'wrong' })
  // On 4x4, 3L is the slice r; on 5x5 it is the middle slice.
  const fourOnly = "[3L' u 3L: U2]"
  expect(permutesExactly(4, [...parseMoves(fourOnly, 4), ...parseMoves('U2', 4)], xcenters('AEC'))).toBe(true)
  expect(checkAlg(u2, 'E', fourOnly)).toEqual({ error: 'wrong' })
})
