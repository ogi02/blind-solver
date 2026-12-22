import { describe, expect, test } from 'vitest'
import { applyMoves, isSolved, parseMoves, permutesExactly, solvedCube, SPEFFZ } from '../cube'
import { checkAlg, findCaseSet, loadCaseSet, overrideId, type CaseAlg, type Overrides } from '../methods/cases'
import type { Grade, Review } from '../review/logs'
import { getProgress } from '../review/schedule'
import {
  caseStats,
  chosenQueue,
  deckCases,
  drillCardId,
  filterCases,
  isWeakCase,
  NO_FILTER,
  sameMoves,
  setupRequest,
  type Deck,
} from './deck'
import { parseCaseList } from './names'

const NOON = new Date(2026, 2, 10, 12).getTime()
const MINUTE = 60_000
const none: Overrides = new Map()
const op = findCaseSet('edge', 'op')!
const m2 = findCaseSet('edge', 'm2')!
const orozco = findCaseSet('corner', 'orozco')!
const algs = (set = op): Deck => ({ set, part: 'algs' })
let count = 0
const review = (card: string, answer: string, grade: Grade, at: number): Review => ({ id: `r${count++}`, card, answer, grade, at })

describe('decks', () => {
  test('letter sets: one case per target, and the second target of a pair where it is another alg', () => {
    const opCases = deckCases(algs(op), none, SPEFFZ)
    expect(opCases.map(({ key }) => key).join(' ')).toBe(Object.keys(op.cases).join(' '))
    expect(opCases[0]).toMatchObject({ id: 'alg/op:edge:A', kind: 'target', letters: 'A', isOwn: false })

    const m2Cases = deckCases(algs(m2), none, SPEFFZ)
    // A is the helper, which needs nothing; C, I, S and W have a second target.
    expect(m2Cases).toHaveLength(21 + 4)
    const c2 = m2Cases.find(({ key }) => key === 'C2')!
    expect(c2).toMatchObject({ kind: 'second', letters: 'C', algCase: 'W', alg: { text: m2.cases.W } })
    expect(m2Cases.find(({ key }) => key === 'C')!.answer).not.toBe(c2.answer)

    // Orozco: every target has a second, which is its alg backwards. B is the helper.
    const orozcoCases = deckCases(algs(orozco), none, SPEFFZ)
    expect(orozcoCases).toHaveLength(40)
    expect(orozcoCases.find(({ key }) => key === 'G2')).toMatchObject({ isBackwards: true, algCase: 'G' })
  })

  test('U2 x-centers: 22 targets without C, B and D as second targets, and the closing U2 in the specials', () => {
    const u2 = findCaseSet('xcenter', 'u2')!
    const cases = deckCases(algs(u2), none, SPEFFZ)
    expect(cases).toHaveLength(24)
    expect(cases.some(({ key }) => key === 'C')).toBe(false)
    expect(cases.find(({ key }) => key === 'B2')).toMatchObject({ kind: 'second', letters: 'B', algCase: 'D', alg: { text: u2.cases.D } })
    expect(cases.find(({ key }) => key === 'D2')).toMatchObject({ kind: 'second', letters: 'D', algCase: 'B', alg: { text: u2.cases.B } })
    const specials = deckCases({ set: u2, part: 'specials' }, none, SPEFFZ)
    expect(specials).toHaveLength(1)
    expect(specials[0]).toMatchObject({ kind: 'parity', alg: { text: 'U2' } })
  })

  test('U2 +-centers: 22 targets without B, A and C as second targets, and the closing U2 in the specials', () => {
    const u2 = findCaseSet('tcenter', 'u2')!
    const cases = deckCases(algs(u2), none, SPEFFZ)
    expect(cases).toHaveLength(24)
    expect(cases.some(({ key }) => key === 'B' || key === 'D')).toBe(false)
    expect(cases.find(({ key }) => key === 'A2')).toMatchObject({ kind: 'second', letters: 'A', algCase: 'C', alg: { text: u2.cases.C } })
    expect(cases.find(({ key }) => key === 'C2')).toMatchObject({ kind: 'second', letters: 'C', algCase: 'A', alg: { text: u2.cases.A } })
    const specials = deckCases({ set: u2, part: 'specials' }, none, SPEFFZ)
    expect(specials).toHaveLength(1)
    expect(specials[0]).toMatchObject({ kind: 'parity', alg: { text: 'U2' } })
    // A 5x5 set: no 3x3 setup scramble.
    expect(setupRequest(u2, cases[0].moves)).toBeNull()
  })

  test('r2 wings: 23 targets with I and S as second targets, and the parity alg in the specials', () => {
    const r2 = findCaseSet('wing', 'r2')!
    const cases = deckCases(algs(r2), none, SPEFFZ)
    // A is the helper, which needs nothing.
    expect(cases).toHaveLength(22 + 2)
    expect(cases.some(({ key }) => key === 'A' || key === 'U')).toBe(false)
    expect(cases.find(({ key }) => key === 'I2')).toMatchObject({ kind: 'second', letters: 'I', algCase: 'S', alg: { text: r2.cases.S } })
    expect(cases.find(({ key }) => key === 'S2')).toMatchObject({ kind: 'second', letters: 'S', algCase: 'I', alg: { text: r2.cases.I } })
    const specials = deckCases({ set: r2, part: 'specials' }, none, SPEFFZ)
    expect(specials).toHaveLength(1)
    expect(specials[0]).toMatchObject({ kind: 'parity', alg: { text: r2.parity } })
    // Every case is exactly the 3-cycle of buffer, its alg's target and helper once the r slice is turned back.
    for (const item of cases) {
      const cycle = [{ type: 'wing' as const, letters: ['U', item.algCase ?? item.letters, 'A'] }]
      expect(permutesExactly(4, [...item.moves, ...parseMoves('r2', 4)], cycle), item.key).toBe(true)
    }
    // There is no 3x3 setup scramble.
    expect(setupRequest(r2, cases[0].moves)).toBeNull()
  })

  test('every case does what its alg is for', () => {
    for (const set of [op, m2, orozco, findCaseSet('corner', 'op')!])
      for (const item of deckCases(algs(set), none, SPEFFZ)) {
        const after = applyMoves(solvedCube(3), [...item.moves, ...parseMoves(set.leaves ?? '', 3)])
        expect(isSolved(after), `${set.id} ${item.key}`).toBe(false)
      }
  })

  test('pair sets: flips and twists go to the specials, with the parity alg', async () => {
    const edges = await loadCaseSet(findCaseSet('edge', '3style')!)
    const main = deckCases(algs(edges), none, SPEFFZ)
    const specials = deckCases({ set: edges, part: 'specials' }, none, SPEFFZ)
    expect(main.length + specials.length - 1).toBe(Object.keys(edges.cases).length)
    expect(specials[0]).toMatchObject({ key: 'parity', kind: 'parity', algCase: null, alg: { text: edges.parity } })
    expect(specials.slice(1).every(({ kind }) => kind === 'flip')).toBe(true)
    expect(specials).toHaveLength(23)
    expect(main.every(({ kind, letters }) => kind === 'pair' && letters.length === 2)).toBe(true)
  })

  test('new cases come in the order of the user’s letters, or in a random order that is the same everywhere', () => {
    // The owner's scheme: X is Z, so X comes last anyway; swap A and W to see the order change.
    const scheme = 'WBCDEFGHIJKLMNOPQRSTUVAX'
    const keys = deckCases(algs(op), none, scheme).map(({ key }) => key)
    expect(keys.slice(-3)).toEqual(['V', 'A', 'X'])
    const random = deckCases(algs(op), none, SPEFFZ, 'random').map(({ key }) => key)
    expect(random).not.toEqual(Object.keys(op.cases))
    expect(deckCases(algs(op), none, SPEFFZ, 'random').map(({ key }) => key)).toEqual(random)
  })
})

describe('own algs', () => {
  const own = (letters: string, text: string): Overrides => {
    const checked = checkAlg(op, letters, text)
    if (!('alg' in checked)) throw new Error(text)
    return new Map<string, CaseAlg>([[overrideId(op, letters), checked.alg]])
  }

  test('an own alg starts the card over; the stats keep the history', () => {
    const before = deckCases(algs(op), none, SPEFFZ).find(({ key }) => key === 'L')!
    const reviews = [review(before.id, before.answer, 3, NOON), review(drillCardId(before.id), before.answer, 2, NOON + MINUTE)]
    expect(getProgress([before], reviews, 0.9, sameMoves).has(before.id)).toBe(true)
    expect(isWeakCase(caseStats([before], reviews).get(before.id))).toBe(true)

    const after = deckCases(algs(op), own('L', "L' (R U R' U' R' F R2 U' R' U' R U R' F') L"), SPEFFZ).find(({ key }) => key === 'L')!
    // A whole alg that does the same moves is the same alg: the card goes on.
    expect(after.isOwn).toBe(true)
    expect(after.answer).toBe(before.answer)

    const other = deckCases(algs(op), own('L', 'L Lw2'), SPEFFZ).find(({ key }) => key === 'L')!
    expect(other.answer).not.toBe(before.answer)
    expect(getProgress([other], reviews, 0.9, sameMoves).has(other.id)).toBe(false)
    expect(caseStats([other], reviews).get(other.id)).toEqual({ seen: 2, passed: 2, last: null })
    expect(isWeakCase(caseStats([other], reviews).get(other.id))).toBe(false)
  })

  test('the second target of M2 follows the own alg of its partner', () => {
    const checked = checkAlg(m2, 'W', "M U2 M U2 M2 M2")
    expect(checked).toHaveProperty('alg')
    const overrides = new Map([[overrideId(m2, 'W'), (checked as { alg: CaseAlg }).alg]])
    const c2 = deckCases(algs(m2), overrides, SPEFFZ).find(({ key }) => key === 'C2')!
    expect(c2.isOwn).toBe(true)
    expect(c2.alg.text).toBe('M U2 M U2 M2 M2')
  })

  test('moves are compared with capitals', () => {
    expect(sameMoves('r U', 'R U')).toBe(false)
    expect(sameMoves('R U', 'R U')).toBe(true)
  })
})

describe('filters and queue', () => {
  const cases = deckCases(algs(op), none, SPEFFZ)

  test('first letter, weak and lists', () => {
    expect(filterCases(cases, { ...NO_FILTER, first: 'L' }, new Map()).map(({ key }) => key)).toEqual(['L'])
    const weak = cases.find(({ key }) => key === 'C')!
    const stats = caseStats(cases, [review(weak.id, weak.answer, 1, NOON), review(cases[0].id, cases[0].answer, 4, NOON)])
    expect(filterCases(cases, { ...NO_FILTER, weak: true }, stats).map(({ key }) => key)).toEqual(['C'])
    expect(filterCases(cases, { ...NO_FILTER, list: 'x' }, stats, new Set(['A', 'X'])).map(({ key }) => key)).toEqual(['A', 'X'])
    // A list that is gone chooses nothing.
    expect(filterCases(cases, { ...NO_FILTER, list: 'x' }, stats)).toEqual([])
  })

  test('second letter for pairs', async () => {
    const corners = await loadCaseSet(findCaseSet('corner', '3style')!)
    const pairs = deckCases(algs(corners), none, SPEFFZ)
    const chosen = filterCases(pairs, { ...NO_FILTER, first: 'D', second: 'G' }, new Map())
    expect(chosen.map(({ key }) => key)).toEqual(['DG'])
  })

  test('the new-card limit is per deck, also with a filter', () => {
    const progressOf = (reviews: Review[]) => getProgress(cases, reviews, 0.9, sameMoves)
    const seen = cases.slice(0, 3).map((item) => review(item.id, item.answer, 4, NOON))
    const progress = progressOf(seen)
    const chosen = filterCases(cases, { ...NO_FILTER, first: 'X' }, new Map())
    expect(chosenQueue(cases, chosen, progress, NOON + MINUTE, 4).fresh.map(({ key }) => key)).toEqual(['X'])
    expect(chosenQueue(cases, chosen, progress, NOON + MINUTE, 3).fresh).toEqual([])
    expect(chosenQueue(cases, cases, progress, NOON + MINUTE, 5).fresh).toHaveLength(2)
  })

  test('lists are typed in the user’s letters', () => {
    const m2Cases = deckCases(algs(m2), none, SPEFFZ)
    expect(parseCaseList('c c2, w  q', m2Cases, SPEFFZ)).toEqual({ keys: ['C', 'C2', 'W', 'Q'], unknown: [] })
    expect(parseCaseList('A U Q2', m2Cases, SPEFFZ)).toEqual({ keys: [], unknown: ['A', 'U', 'Q2'] })
    const scheme = SPEFFZ.replace('X', 'Z')
    expect(parseCaseList('Z', m2Cases, scheme).keys).toEqual(['X'])
  })
})

describe('setup scramble', () => {
  test('3x3 only; the centers are solved for the solver, and M2 is added at the end', () => {
    const c = deckCases(algs(m2), none, SPEFFZ).find(({ key }) => key === 'C')!
    const request = setupRequest(m2, c.moves)!
    expect(request.after).toBe('M2')
    const centersOnly = applyMoves(solvedCube(3), parseMoves(request.state, 3))
    expect(isSolved(applyMoves(centersOnly, parseMoves(`M2 ${c.answer}`, 3)))).toBe(true)
    const l = deckCases(algs(op), none, SPEFFZ).find(({ key }) => key === 'L')!
    expect(setupRequest(op, l.moves)).toMatchObject({ after: '' })
  })
})
