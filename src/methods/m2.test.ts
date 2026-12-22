import { expect, test } from 'vitest'
import { applyMoves, invert, parseMoves, permutesExactly, solvedCube, SPEFFZ, stickerName, type Cycle } from '../cube'
import { checkAlg, defaultAlg, findCaseSet, letterToSolve, wholeAlg } from './cases'
import { M2_PARITY } from './m2'
import { OP_PARITY } from './op'

const m2 = findCaseSet('edge', 'm2')!
const targets = Object.keys(m2.cases)
const solve = (memo: string) =>
  [...memo].flatMap((letter, index) => wholeAlg(m2, defaultAlg(m2, letterToSolve(m2, letter, index))))
const edges = (...cycles: string[]): Cycle[] => cycles.map((letters) => ({ type: 'edge', letters: [...letters] }))
const pieceOf = (letter: string) => [...stickerName(3, 'edge', letter)].sort().join('')

test('every target has an alg that is right once the M slice is turned back', () => {
  expect(targets.join('')).toBe(SPEFFZ.replace(/[KU]/g, ''))
  for (const letter of targets) {
    const { text, isSetup } = defaultAlg(m2, letter)
    expect(checkAlg(m2, letter, text), letter).toEqual({ alg: { text, isSetup } })
  }
})

test('every two targets make exactly their cycle, with the centers solved', () => {
  let pairs = 0
  for (const first of targets)
    for (const second of targets) {
      if (first === second) continue
      const cycles = pieceOf(first) === pieceOf(second) ? edges('UK', `${first}${second}`) : edges(`U${first}${second}`)
      expect(permutesExactly(3, solve(`${first}${second}`), cycles), `${first}${second}`).toBe(true)
      pairs++
    }
  expect(pairs).toBe(22 * 21)
})

test('without the other letter, a target in the M slice goes wrong in the second place', () => {
  for (const letter of 'CISW') {
    const moves = ['D', letter].flatMap((target) => wholeAlg(m2, defaultAlg(m2, target)))
    expect(permutesExactly(3, moves, edges(`UD${letter}`)), letter).toBe(false)
  }
})

test('I and S: the main algs do the same as the old ones, and S is the inverse of I', () => {
  const effect = (moves: ReturnType<typeof parseMoves>) => [...applyMoves(solvedCube(3), moves).stickers]
  const i = parseMoves(m2.cases.I, 3)
  const s = parseMoves(m2.cases.S, 3)
  expect(m2.cases.I).toBe("U' R' F' R S R' F R S' U M2")
  expect(m2.cases.S).toBe("M2 U' S R' F' R S' R' F R U")
  expect(effect(i)).toEqual(effect(parseMoves("D M' U R2 U' M U R2 U' D' M2", 3)))
  expect(effect(s)).toEqual(effect(invert(i)))
  expect(effect([...i, ...s])).toEqual(effect([]))
})

test('parity: turns the M slice back and leaves a swap for the corners', () => {
  // A single {A}: the buffer and UB have changed places, and one M2 is done.
  const after = (alg: string) => parseMoves(`M2 ${alg}`, 3)
  // The buffer and UB are solved now, but UB and UL have changed places.
  expect(permutesExactly(3, after(M2_PARITY), edges('UDA'))).toBe(true)
  // With the parity alg of OP, two corners change places instead.
  expect(permutesExactly(3, after(`${M2_PARITY} ${OP_PARITY}`), [...edges('UA'), { type: 'corner', letters: ['B', 'C'] }])).toBe(true)
})

test('own algs: setups, whole algs, and what does not fit the method', () => {
  expect(checkAlg(m2, 'E', "l U' R' U")).toEqual({ error: 'wrong' })
  expect(checkAlg(m2, 'L', "x' x U' L' U")).toMatchObject({ alg: { isSetup: true } })
  expect(checkAlg(m2, 'L', "U' L' U M2 U' L U")).toMatchObject({ alg: { isSetup: false } })
  expect(checkAlg(m2, 'A', 'M2')).toEqual({ alg: { text: 'M2', isSetup: false } })
  expect(checkAlg(m2, 'W', "U2 M' U2 M'")).toEqual({ error: 'wrong' })
  // Exactly the cycle DF, UF, UB: that leaves the M slice as it was, so the next target would go wrong.
  expect(checkAlg(m2, 'C', "U2 M' U2 M")).toEqual({ error: 'wrong' })
})
