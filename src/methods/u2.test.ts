import { describe, expect, test } from 'vitest'
import {
  applyMoves,
  invert,
  isSolved,
  letterAt,
  letterTable,
  METHODS,
  PIECE_TYPES,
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
import { Database } from '../data/db'
import { checkAlg, defaultAlg, findCaseSet, letterToSolve, memoMoves, readOverrides, saveOverride, wholeAlg } from './cases'
import { M2_PARITY } from './m2'
import { R2_PARITY } from './r2'
import { searchU2Setups } from './u2Search'
import { traceCenters } from './u2Trace'

const uLayer = (n: CubeSize) => stickersOf(n).filter(({ piece }) => piece[1] === n - 1).map(({ index }) => index)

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

/** The algs before #117. */
const OLD_XCENTERS = {
  B: "U2 [r: [f u f', U']]",
  D: "U2 [f': [r' u' r, U]]",
  U: "f R2 u2 R2 f'",
  V: "f' R u2 R' f",
  W: "r F2 u2 F2 r'",
  X: "D f R2 u2 R2 f'",
}
const OLD_TCENTERS = { A: "U2 [r: [f E' f', U']]", C: "[r: [U', f E' f']] U2" }

const TYPES = [
  // Buffer Ubl, helper Ufr, specials Ubr and Ufl.
  { type: 'xcenter', names: ['Ubl', 'Ubr', 'Ufr', 'Ufl'], buffer: 'A', helper: 'C', special: 'BD', sizes: [4, 5], old: OLD_XCENTERS },
  // Buffer Ul, helper Ur, specials Ub and Uf.
  { type: 'tcenter', names: ['Ub', 'Ur', 'Uf', 'Ul'], buffer: 'D', helper: 'B', special: 'AC', sizes: [5], old: OLD_TCENTERS },
] as const

describe.each(TYPES)('U2 for $type', ({ type, names, buffer, helper, special, sizes, old }) => {
  const u2 = findCaseSet(type, 'u2')!
  const targets = Object.keys(u2.cases)
  const cycles = (...letters: string[]): Cycle[] => letters.map((cycle) => ({ type, letters: [...cycle] }))
  const [first, second] = special
  const places = (n: CubeSize) => letterTable(n, type)

  test('every target but the buffer has an alg that works on every cube of the set', () => {
    expect(METHODS[type]).toEqual([{ id: 'u2', buffer, helper }])
    expect([u2.size, ...(u2.alsoSizes ?? [])]).toEqual(sizes)
    expect(targets.join('')).toBe(SPEFFZ.replace(buffer, ''))
    expect([...'ABCD'].map((letter) => stickerName(5, type, letter))).toEqual(names)
    for (const letter of targets) {
      const { text, isSetup } = defaultAlg(u2, letter)
      expect(isSetup, letter).toBe(!special.includes(letter))
      expect(checkAlg(u2, letter, text), letter).toEqual({ alg: { text, isSetup } })
    }
    expect(defaultAlg(u2, helper).text).toBe('')
    expect(u2.closingTarget).toBe(helper)
  })

  test('a setup brings the target to the helper and leaves the rest of the U layer alone', () => {
    for (const n of sizes) {
      const at = places(n)[SPEFFZ.indexOf(helper)]
      for (const letter of targets) {
        if (special.includes(letter) || letter === helper) continue
        const moves = parseMoves(defaultAlg(u2, letter).text, n)
        expect(moves.length, letter).toBeGreaterThanOrEqual(3)
        expect(moves.length, letter).toBeLessThanOrEqual(6)
        expect(moves.every(({ family }) => !'UL'.includes(family) && family !== 'B'), letter).toBe(true)
        const { stickers } = applyMoves(solvedCube(n), moves)
        expect(stickers[at], `${n} ${letter}`).toBe(places(n)[SPEFFZ.indexOf(letter)])
        for (const position of uLayer(n)) if (position !== at) expect(stickers[position], `${n} ${letter}`).toBe(position)
      }
    }
  })

  test('the setups are the shortest that the search finds, up to four moves', () => {
    const found = searchU2Setups(type, 4)
    const short = Object.fromEntries(
      targets.filter((letter) => !special.includes(letter) && letter !== helper && parseMoves(u2.cases[letter], 5).length <= 4).map((letter) => [letter, u2.cases[letter]]),
    )
    expect(found).toEqual(short)
  })

  test('every two targets make exactly their cycle, also the specials and the helper', () => {
    let pairs = 0
    for (const n of sizes)
      for (const one of targets)
        for (const two of targets) {
          // The same place twice puts the piece there and takes it back.
          const expected = one === two ? [] : cycles(`${buffer}${one}${two}`)
          expect(permutesExactly(n, memoMoves(u2, one + two, undefined, n), expected), `${n} ${one}${two}`).toBe(true)
          pairs++
        }
    expect(pairs).toBe(sizes.length * 23 * 23)
  })

  test('the algs of #117 do exactly the same as the ones that they replace', () => {
    for (const n of sizes)
      for (const [letter, text] of Object.entries(old)) {
        expect(u2.cases[letter], letter).not.toBe(text)
        const after = (alg: string) => applyMoves(solvedCube(n), wholeAlg(u2, { ...defaultAlg(u2, letter), text: alg }, n)).stickers
        expect(after(u2.cases[letter]), `${n} ${letter}`).toEqual(after(text))
      }
  })

  test("own algs stay as they are, also those that were the app's own before #117", async () => {
    const database = new Database(`u2-own-${type}`)
    const own = Object.entries({ ...old, P: `u u' ${u2.cases.P}` })
    for (const [letter, text] of own) {
      const checked = checkAlg(u2, letter, text)
      if (!('alg' in checked)) throw new Error(`${text} does not solve ${letter}`)
      await saveOverride(database, u2, letter, checked.alg)
    }
    const expected = own.map(([letter, text]) => [`${u2.id}/${letter}`, { text, isSetup: !special.includes(letter) }])
    expect(Object.fromEntries(await readOverrides(database, u2))).toEqual(Object.fromEntries(expected))
  })

  test('without the other letter, a special goes wrong in the second place', () => {
    const plain = targets.find((letter) => !special.includes(letter) && letter !== helper)!
    for (const n of sizes)
      for (const letter of special) {
        const moves = [plain, letter].flatMap((target) => wholeAlg(u2, defaultAlg(u2, target), n))
        expect(permutesExactly(n, moves, cycles(`${buffer}${plain}${letter}`), { centersByColour: true }), letter).toBe(false)
        expect(letterToSolve(u2, letter, 1)).toBe(letter === first ? second : first)
        expect(letterToSolve(u2, letter, 0)).toBe(letter)
      }
  })

  test('a single target leaves the U layer half turned, and the helper as the last target turns it back', () => {
    const plain = targets.find((letter) => !special.includes(letter) && letter !== helper)!
    for (const n of sizes) {
      const corners = (state: CubeState) => isSolved(state, 'corner')
      const one = applyMoves(solvedCube(n), memoMoves(u2, plain, undefined, n))
      expect(corners(one)).toBe(false)
      expect(corners(applyMoves(one, parseMoves('U2', n)))).toBe(true)
      expect(permutesExactly(n, memoMoves(u2, plain + helper, undefined, n), cycles(`${buffer}${plain}${helper}`))).toBe(true)
      // The buffer holds a piece for the target, whose piece is white: one target, then the helper, which only moves white centers.
      const swapped = solvedCube(n).stickers.slice()
      const [a, b] = [buffer, plain].map((letter) => places(n)[SPEFFZ.indexOf(letter)])
      ;[swapped[a], swapped[b]] = [swapped[b], swapped[a]]
      const solved = applyMoves({ n, stickers: swapped }, memoMoves(u2, plain + helper, undefined, n))
      expect(isSolved(solved)).toBe(true)
      expect(isSolved(solved, undefined, { centersByColour: false })).toBe(false)
    }
  })

  test('traced by colour, every scramble ends with these centers solved and nothing else moved', () => {
    for (const n of sizes)
      for (let seed = 1; seed <= 20; seed++) {
        const scrambled = applyMoves(solvedCube(n), parseMoves(scramble(n, seed), n))
        const memo = traceCenters(scrambled, type)
        expect(memo.length % 2, memo).toBe(0)
        const solved = applyMoves(scrambled, memoMoves(u2, memo, undefined, n))
        expect(isSolved(solved, type), `${n} ${seed} ${memo}`).toBe(true)
        // Everything else is where the scramble left it.
        const others = stickersOf(n).filter(({ index }) => !places(n).includes(index))
        expect(others.every(({ index }) => solved.stickers[index] === scrambled.stickers[index]), `${n} ${seed}`).toBe(true)
      }
  })

  test('the parity alg of r2 wings leaves these centers solved by colour (#17)', () => {
    for (const n of sizes) {
      // After an odd number of r2 targets, the r slice is half turned.
      const state = applyMoves(solvedCube(n), parseMoves(`r2 ${R2_PARITY}`, n))
      expect(isSolved(state, type), `${n}`).toBe(true)
    }
  })
})

describe('U2 for +-centers', () => {
  const u2 = findCaseSet('tcenter', 'u2')!

  test('are only on a 5x5', () => {
    expect(PIECE_TYPES[4]).not.toContain('tcenter')
    expect(() => letterTable(4, 'tcenter')).toThrow(RangeError)
    expect(u2.alsoSizes).toBeUndefined()
    // An own alg is checked on the 5x5: M is its middle slice.
    expect(checkAlg(u2, 'P', "3R' E 3R")).toEqual({ error: 'wrong' })
    expect(checkAlg(u2, 'P', "2R E 2R'")).toEqual({ alg: { text: "r E r'", isSetup: true } })
  })

  test('A and C are the swaps for I and Q, with M before them and U2, M back and U2 after them', () => {
    for (const [letter, there, back, near] of [['A', 'M', "M'", 'I'], ['C', "M'", 'M', 'Q']]) {
      expect(letterAt(applyMoves(solvedCube(5), parseMoves(there, 5)), 'tcenter', near)).toBe(letter)
      const built = [...parseMoves(there, 5), ...wholeAlg(u2, defaultAlg(u2, near)), ...parseMoves(`U2 ${back} U2`, 5)]
      expect(parseMoves(u2.cases[letter], 5), letter).toEqual(built)
    }
    expect([u2.cases.A, u2.cases.C]).toEqual(["[M: [S' u S, U2]] U2", "[M': [S' u' S, U2]] U2"])
    // C is not A backwards.
    expect(invert(parseMoves(u2.cases.A, 5))).not.toEqual(parseMoves(u2.cases.C, 5))
  })

  test('an odd number of M2 midge targets and the M2 parity alg leave the +-centers and x-centers solved by colour', () => {
    // On a 5x5, the M of a 3x3 alg is the middle slice: an odd number of M2 targets leaves it half turned.
    const state = applyMoves(solvedCube(5), parseMoves(`M2 ${M2_PARITY}`, 5))
    for (const type of ['tcenter', 'xcenter'] as const) expect(isSolved(state, type), type).toBe(true)
    // Half turned alone, it would not be.
    expect(isSolved(applyMoves(solvedCube(5), parseMoves('M2', 5)), 'tcenter')).toBe(false)
  })

  test('every pair of M2 midge targets leaves the +-centers and x-centers solved by colour', () => {
    // On a 5x5, the M of the M2 algs is the middle slice, as the +-center lesson says.
    const m2 = findCaseSet('edge', 'm2')!
    const targets = Object.keys(m2.cases)
    let pairs = 0
    for (const first of targets)
      for (const second of targets) {
        if (first === second) continue
        const moves = [first, second].flatMap((letter, index) => wholeAlg(m2, defaultAlg(m2, letterToSolve(m2, letter, index)), 5))
        const state = applyMoves(solvedCube(5), moves)
        expect(isSolved(state, 'tcenter') && isSolved(state, 'xcenter'), `${first}${second}`).toBe(true)
        pairs++
      }
    expect(pairs).toBe(22 * 21)
  })

  test('the r2 parity alg also leaves the x-centers solved by colour, after +-centers and wings on a 5x5', () => {
    const state = applyMoves(solvedCube(5), parseMoves(`r2 ${R2_PARITY}`, 5))
    expect(isSolved(state, 'xcenter') && isSolved(state, 'tcenter')).toBe(true)
    expect(isSolved(applyMoves(solvedCube(5), parseMoves('r2', 5)), 'tcenter')).toBe(false)
  })
})

describe('U2 for x-centers', () => {
  const u2 = findCaseSet('xcenter', 'u2')!
  const xcenters = (...letters: string[]): Cycle[] => letters.map((cycle) => ({ type: 'xcenter', letters: [...cycle] }))

  test('the alg of D is the alg of B backwards', () => {
    expect([u2.cases.B, u2.cases.D]).toEqual(["[Rw' F': [U r U', l']] U2", "U2 [Rw' F': [l', U r U']]"])
    for (const n of [4, 5] as const) expect(invert(parseMoves(u2.cases.B, n))).toEqual(parseMoves(u2.cases.D, n))
  })

  test('U, W and X go to V first, with one D turn and the setup of V after it', () => {
    expect(u2.cases.V).toBe("r2 D' r2 D r2")
    for (const [letter, move] of [['U', 'D'], ['W', "D'"], ['X', 'D2']]) {
      expect(u2.cases[letter]).toBe(`${move} ${u2.cases.V}`)
      for (const n of [4, 5] as const) expect(letterAt(applyMoves(solvedCube(n), parseMoves(move, n)), 'xcenter', 'V'), `${n}`).toBe(letter)
    }
  })

  test('the parity alg of r2 wings undoes itself', () => {
    for (const n of [4, 5] as const) expect(isSolved(applyMoves(solvedCube(n), [...parseMoves(R2_PARITY, n), ...invert(parseMoves(R2_PARITY, n))]))).toBe(true)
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
})
