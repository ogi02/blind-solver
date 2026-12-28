// @vitest-environment node
import { beforeAll, describe, expect, test } from 'vitest'
import { applyMoves, formatAlg, letterAt, parseMoves, permutesExactly, pieceStatus, simplify, solvedCube, SPEFFZ, type PieceType } from '../cube'
import { findCaseSet, loadAllCaseSets } from '../methods/cases'

beforeAll(loadAllCaseSets)
import { getLesson, type Block, type SolveBlock } from './lesson'

const flatten = (blocks: Block[]): Block[] =>
  blocks.flatMap((block) => (block.kind === 'choice' ? [block, ...flatten(block.basic), ...flatten(block.advanced)] : [block]))
const solvesOf = (name: string) => {
  const { chapters, tips } = getLesson(name, 'en')!
  return [...chapters, ...tips].flatMap((chapter) => flatten(chapter.blocks)).flatMap((block) => (block.kind === 'solve' ? [block] : []))
}
const state = (alg: string) => applyMoves(solvedCube(3), parseMoves(alg, 3))
/** Where each listed sticker of a solved cube is after the alg. */
const where = (type: PieceType, alg: string, letters: string) => {
  const now = state(alg)
  return [...letters].map((letter) => SPEFFZ[[...SPEFFZ].findIndex((place) => letterAt(now, type, place) === letter)]).join('')
}

/** Letters that are not where the piece at the letter before belongs: none, if the memo is traced right. */
function wrongLetters(block: SolveBlock, type: PieceType, buffer: string, swap: Record<string, string> = {}) {
  const scrambled = state(block.scramble)
  const memo = type === 'edge' ? block.edges : block.corners
  const seen = (letter: string) => {
    const home = letterAt(scrambled, type, letter)
    return swap[home] ?? home
  }
  return memo.split(' ').flatMap((cycle, index) =>
    [...cycle].filter((letter, at) => (at > 0 || index === 0) && seen(at > 0 ? cycle[at - 1] : buffer) !== letter),
  )
}

/** The pair and the alg that the chapter on setups gives as the inverse of its own example, checked on the cube. */
function backwards(name: 'edge/3style' | 'corner/3style') {
  const { blocks } = getLesson(name, 'en')!.chapters.find(({ id }) => id === 'setups')!
  const [example, ...more] = blocks.flatMap((block) => (block.kind === 'case' ? [block] : []))
  expect(more).toEqual([])
  const text = blocks.find((block) => block.kind === 'text' && block.spans[0].kind === 'text' && block.spans[0].text.startsWith('A pair backwards'))
  if (text?.kind !== 'text') throw new Error('No text')
  const pair = text.spans.flatMap((span) => (span.kind === 'letters' ? [span.letters] : []))
  const algs = text.spans.flatMap((span) => (span.kind === 'alg' ? [span.text] : []))
  expect([pair.length, algs.length]).toEqual([1, 1])
  expect(pair[0]).toBe([...example.letter].reverse().join(''))
  const [type] = name.split('/') as ['edge' | 'corner']
  expect(permutesExactly(3, parseMoves(algs[0], 3), [{ type, letters: ['C', ...pair[0]] }])).toBe(true)
  expect(state(`${example.alg} ${algs[0]}`).stickers).toEqual(solvedCube(3).stickers)
  return [pair[0], algs[0]]
}

describe('the lesson on 3-style edges', () => {
  const edges = findCaseSet('edge', '3style')!
  const solves = solvesOf('edge/3style')

  test('the examples are traced from UF', () => {
    const swapped = { A: 'D', D: 'A', Q: 'E', E: 'Q' }
    expect(solves.map((block) => block.edges)).toEqual(['FTGAMEJWRU', 'PMSAKHLTVG DE', 'KQFEVHMNG', 'KEVHMNG ALA'])
    expect(solves.map((block, index) => wrongLetters(block, 'edge', 'C', index === 3 ? swapped : {}))).toEqual([[], [], [], []])
    // The corners: OP from E (UBL), 3-style from UFR, and OP again.
    expect(solves.map((block, index) => wrongLetters(block, 'corner', index === 2 ? 'C' : 'E'))).toEqual([[], [], [], []])
    // The letters that the text names.
    expect(letterAt(state(solves[1].scramble), 'edge', 'D')).toBe('E')
  })

  test('the commutator step by step', () => {
    expect(edges.cases.BF).toBe("[U', R' E R]")
    // Where the stickers of UF, UR and LF are after each step.
    expect(where('edge', "U'", 'CBF')).toBe('BAF')
    expect(where('edge', "U' R' E R", 'CF')[1]).toBe('B')
    expect(where('edge', "U' R' E R U", 'BF')).toBe('BC')
    expect(where('edge', "U' R' E R U R' E' R", 'CBF')).toBe('BFC')
    // The insert leaves the rest of the U layer alone.
    expect(where('edge', "R' E R", 'ACDIQE')).toBe('ACDIQE')
  })

  test('setups, merged moves and pairs backwards', () => {
    expect(edges.cases.BD).toBe("[M2 U: [M, U2]]")
    expect(formatAlg(simplify(parseMoves(edges.cases.BD, 3), 3), 3)).toBe("M2 U M U2 M' U M2")
    expect(backwards('edge/3style')).toEqual(['DB', edges.cases.DB])
  })

  test('flips and parity as the text says', () => {
    const flip = parseMoves(edges.cases.DE, 3)
    expect(edges.cases.ED).toBe(edges.cases.DE)
    expect(permutesExactly(3, flip, [{ type: 'edge', letters: ['C', 'I'] }, { type: 'edge', letters: ['D', 'E'] }])).toBe(true)
    const [, , parity] = solves
    expect([parity.edges.slice(-1), parity.corners.slice(-1)]).toEqual(['G', 'S'])
  })
})

describe('the lesson on 3-style corners', () => {
  const corners = findCaseSet('corner', '3style')!
  const solves = solvesOf('corner/3style')

  test('the examples are traced from UFR', () => {
    expect(solves.map((block) => block.corners)).toEqual(['NRFKSU', 'L APQWE DI', 'GBPRWIS', 'GBPRWIS'])
    expect(solves.map((block) => wrongLetters(block, 'corner', 'C'))).toEqual([[], [], [], []])
    // The edges: 3-style from UF, and OP from UR.
    expect(solves.map((block) => wrongLetters(block, 'edge', block.edgeMethod === 'op' ? 'B' : 'C'))).toEqual([[], [], [], []])
  })

  test('the commutator step by step', () => {
    expect(corners.cases.BG).toBe("[R' D R, U]")
    expect(where('corner', "R' D R", 'G')).toBe('C')
    expect(where('corner', "R' D R", 'C')).not.toMatch(/[ABCD]/)
    expect(where('corner', "R' D R U", 'GB')).toBe('DC')
    expect(where('corner', "R' D R U R' D' R", 'BC')).toBe('GC')
    expect(where('corner', "R' D R U R' D' R U'", 'CBG')).toBe('BGC')
    expect(where('corner', "R' D R", 'ABDEFIQNR')).toBe('ABDEFIQNR')
  })

  test('setups, merged moves and pairs backwards', () => {
    expect(corners.cases.DU).toBe("[D': [L2, D' R2 D]]")
    expect(formatAlg(simplify(parseMoves(corners.cases.DU, 3), 3), 3)).toMatch(/ D2$/)
    expect(backwards('corner/3style')).toEqual(['UD', corners.cases.UD])
  })

  test('the twist algs twist as the tip says', () => {
    expect(new Set(['DI', 'IF', 'FD'].map((pair) => corners.cases[pair])).size).toBe(1)
    const twisted = state(corners.cases.DI)
    expect(['C', 'D'].map((letter) => pieceStatus(twisted, 'corner', letter))).toEqual(['twisted-ccw', 'twisted-cw'])
  })
})
