// @vitest-environment node
import { beforeAll, expect, test } from 'vitest'
import { applyMoves, expand, formatAlg, invert, isSolved, parseAlg, parseMoves, permutesExactly, pieceStatus, simplify, solvedCube, SPEFFZ, stickerName } from '../cube'
import { Database } from '../data/db'
import { checkAlg, defaultAlg, findCaseSet, isLoaded, loadAllCaseSets, memoMoves, readOverrides, revertOverride, saveOverride, writtenOut } from './cases'
import { J_PERM, pairEffect } from './threeStyle'
import { invertCommutator, moveCount, searchTurns } from './threeStyleSearch'
import CORNERS from './three-style-corners.json'

const edges = findCaseSet('edge', '3style')!
const corners = findCaseSet('corner', '3style')!
beforeAll(loadAllCaseSets)

test('the cases come in a file of their own, loaded when needed', () => {
  expect(isLoaded(edges) && isLoaded(corners)).toBe(true)
  expect(Object.keys(edges.cases)).toHaveLength(462)
})

const pieceOf = (type: 'edge' | 'corner', letter: string) => [...stickerName(3, type, letter)].sort().join('')

test.each([
  ['edge', edges, 'CI', 440, 22],
  ['corner', corners, 'CJM', 378, 42],
] as const)('%s: one alg for every pair of targets from the buffer', (type, set, buffer, cycles, turns) => {
  const targets = [...SPEFFZ].filter((letter) => !buffer.includes(letter))
  const pairs = targets.flatMap((first) => targets.filter((second) => second !== first).map((second) => first + second))
  const samePiece = pairs.filter(([first, second]) => pieceOf(type, first) === pieceOf(type, second))
  expect(Object.keys(set.cases).sort()).toEqual(pairs.sort())
  expect(pairs.length - samePiece.length).toBe(cycles)
  expect(samePiece).toHaveLength(turns)
})

test.each([edges, corners])('$id: every alg does exactly its pair, centers and orientation included', (set) => {
  for (const [pair, text] of Object.entries(set.cases)) {
    // As the app writes it, and checked as an own alg is.
    expect(checkAlg(set, pair, text), pair).toEqual({ alg: { text, isSetup: false } })
    const moves = parseMoves(text, 3)
    if (pieceOf(set.type as 'edge', pair[0]) !== pieceOf(set.type as 'edge', pair[1])) {
      // The buffer piece goes to the first target, that piece to the second, and that one to the buffer.
      expect(permutesExactly(3, moves, [{ type: set.type, letters: ['C', pair[0], pair[1]] }]), pair).toBe(true)
    } else {
      const state = applyMoves(solvedCube(3), moves)
      const turned = [...SPEFFZ].filter((letter) => pieceStatus(state, set.type, letter) !== 'solved').map((letter) => pieceOf(set.type as 'edge', letter))
      expect(new Set(turned), pair).toEqual(new Set([pieceOf(set.type as 'edge', 'C'), pieceOf(set.type as 'edge', pair[0])]))
      expect(isSolved(state, set.type === 'edge' ? 'corner' : 'edge'), pair).toBe(true)
    }
  }
})

test.each([edges, corners])('$id: written out, every alg does the same with the turns of a layer joined', (set) => {
  const start = applyMoves(solvedCube(3), parseMoves("R U2 F' L D B2 R' F", 3))
  for (const [pair, text] of Object.entries(set.cases)) {
    const written = writtenOut(set, { text, isSetup: false })
    const moves = parseMoves(written, 3)
    expect(applyMoves(start, moves), pair).toEqual(applyMoves(start, parseMoves(text, 3)))
    // Nothing is left to join, also with a parallel layer between.
    expect(simplify(moves, 3), pair).toEqual(moves)
    const families = moves.map(({ family }) => family)
    expect(families.some((family, i) => family === families[i + 1]), `${pair}: ${written}`).toBe(false)
  }
})

test('only the written-out line of 3-style is joined, and only where there are brackets', () => {
  const written = (text: string, set = corners) => writtenOut(set, { text, isSetup: false })
  expect(written(corners.cases.BE)).toBe("R U R D R' U' R D' R2")
  expect(written(corners.cases.BF)).toBe("R2 D' R U' R' D R U R")
  expect(written("[U: [D, R]]")).toBe("U D R D' R' U'")
  expect(written("[U D: [U', R]]")).toBe("D R U R' D' U'")
  expect(written("R R U D U'")).toBe("R R U D U'")
  expect(written("[R: R U]", findCaseSet('corner', 'orozco')!)).toBe("R R U R'")
})

test.each([edges, corners])('$id: commutators with a setup of up to three moves, and the other order is the inverse', (set) => {
  for (const [pair, text] of Object.entries(set.cases)) {
    const nodes = parseAlg(text, 3)
    expect(nodes, pair).toHaveLength(1)
    const [node] = nodes
    const commutator = node.type === 'conjugate' ? node.b[0] : node
    if (node.type === 'conjugate') expect(expand(node.a).length, pair).toBeLessThanOrEqual(3)
    expect(commutator.type, pair).toBe('commutator')
    if (pieceOf(set.type as 'edge', pair[0]) === pieceOf(set.type as 'edge', pair[1])) continue
    const other = set.cases[pair[1] + pair[0]]
    expect(other, pair).toBe(invertCommutator(text))
    expect(parseMoves(other, 3)).toEqual(invert(parseMoves(text, 3)))
  }
})

test('short algs: at most 13 moves for a 3-cycle', () => {
  const longest = (set: typeof edges) =>
    Math.max(...Object.entries(set.cases).filter(([[a, b]]) => pieceOf(set.type as 'edge', a) !== pieceOf(set.type as 'edge', b)).map(([, text]) => moveCount(text)))
  expect(longest(edges)).toBeLessThanOrEqual(10)
  expect(longest(corners)).toBeLessThanOrEqual(13)
  // Pure commutators where the pieces allow it.
  expect(moveCount(corners.cases.PT)).toBe(8)
})

test('the twists in the file are what the search finds', { timeout: 30_000 }, () => {
  const twists = Object.fromEntries(Object.entries(CORNERS).filter(([[a, b]]) => pieceOf('corner', a) === pieceOf('corner', b)))
  expect(searchTurns('corner')).toEqual(twists)
})

test('a pair is two swaps with the buffer', () => {
  expect(pairEffect('edge', 'AB')).toEqual([{ type: 'edge', letters: ['A', 'B', 'C'] }])
  expect(pairEffect('edge', 'AQ')).toEqual([{ type: 'edge', letters: ['A', 'Q'] }, { type: 'edge', letters: ['C', 'I'] }])
  // Twists: three pairs do the same.
  const twist = pairEffect('corner', 'DI')
  expect(pairEffect('corner', 'IF')).toEqual(twist)
  expect(pairEffect('corner', 'FD')).toEqual(twist)
  expect(pairEffect('corner', 'DF')).not.toEqual(twist)
})

test('a whole memo: pairs, and the last of an odd number with UR or UBR', () => {
  const scrambled = applyMoves(solvedCube(3), invert(parseMoves(`${edges.cases.AB} ${edges.cases.DQ}`, 3)))
  expect(isSolved(applyMoves(scrambled, memoMoves(edges, 'AB DQ')))).toBe(true)
  // One target left: the J-perm fixes what pairing it with UBR leaves, together with UF and UR.
  const lastTwo = [...memoMoves(corners, 'G'), ...memoMoves(edges, 'E'), ...parseMoves(J_PERM, 3)]
  expect(permutesExactly(3, lastTwo, [{ type: 'corner', letters: ['C', 'G'] }, { type: 'edge', letters: ['C', 'E'] }])).toBe(true)
  // UBR itself needs nothing, and its other stickers are a twist with the buffer.
  expect(memoMoves(corners, 'B')).toEqual([])
  expect(memoMoves(corners, 'N')).toEqual(parseMoves(corners.cases.NB, 3))
})

test('own algs for a pair are checked, saved and reverted', async () => {
  const flat = formatAlg(parseMoves(edges.cases.BD, 3), 3)
  expect(checkAlg(edges, 'BD', flat)).toEqual({ alg: { text: flat, isSetup: false } })
  expect(checkAlg(edges, 'DB', flat)).toEqual({ error: 'wrong' })
  expect(checkAlg(corners, 'AB', defaultAlg(corners, 'BA').text)).toEqual({ error: 'wrong' })
  const database = new Database('three-style')
  await saveOverride(database, corners, 'PT', { text: "R U R' D' R U' R' D", isSetup: false })
  await database.save('alg', [{ id: 'corner/3style/CJ', data: { text: 'R' } }])
  expect([...(await readOverrides(database, corners))]).toEqual([['corner/3style/PT', { text: "R U R' D' R U' R' D", isSetup: false }]])
  await revertOverride(database, corners, 'PT')
  expect((await readOverrides(database, corners)).size).toBe(0)
})
