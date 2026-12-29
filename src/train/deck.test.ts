import { describe, expect, test } from 'vitest'
import { applyMoves, isSolved, parseMoves, permutesExactly, pieceStatus, solvedCube, stickerName, type Cycle } from '../cube'
import { checkAlg, findCaseSet, loadCaseSet, overrideId, type CaseAlg, type CaseSet, type Overrides } from '../methods/cases'
import { getLesson } from '../learn/lesson'
import { drillPath, readChoice } from './address'
import { chooseCases, EVERYTHING, goBack, goNext, hasTargetChoice, newRound, openAlg, startWalk, trainCases, type TargetChoice, type Walk } from './deck'

const pieceOf = (letter: string) => [...stickerName(3, 'corner', letter)].sort().join('')
const none: Overrides = new Map()
const setOf = (id: string) => findCaseSet(...(id.split('/') as [string, string]))!
const op = setOf('edge/op')
const m2 = setOf('edge/m2')
const orozco = setOf('corner/orozco')
const cases = (set: CaseSet, overrides = none) => trainCases(set, overrides)
const caseOf = (set: CaseSet, key: string, overrides = none) => cases(set, overrides).find((item) => item.key === key)
const keysOf = (set: CaseSet, kind: string) => cases(set).filter((item) => item.kind === kind).map(({ key }) => key)

describe('cases', () => {
  test('letter sets: one case per target, and the second target of a pair where it is another alg', () => {
    expect(keysOf(op, 'target').join(' ')).toBe(Object.keys(op.cases).join(' '))
    expect(keysOf(op, 'second')).toEqual([])
    expect(caseOf(op, 'A')).toMatchObject({ kind: 'target', letters: 'A', isOwn: false })

    // A is the helper, which needs nothing; C, I, S and W have a second target.
    expect(keysOf(m2, 'target')).toHaveLength(21)
    expect(caseOf(m2, 'A')).toBeUndefined()
    expect(keysOf(m2, 'second')).toEqual(['C2', 'I2', 'S2', 'W2'])
    expect(caseOf(m2, 'C2')).toMatchObject({ letters: 'C', alg: { text: m2.cases.W } })
    expect(caseOf(m2, 'C')!.moves).not.toBe(caseOf(m2, 'C2')!.moves)

    // Orozco: every target has a second, which is its alg backwards. B is the helper.
    expect(keysOf(orozco, 'target')).toHaveLength(20)
    expect(keysOf(orozco, 'second')).toHaveLength(20)
    expect(caseOf(orozco, 'G2')).toMatchObject({ isBackwards: true })
  })

  test('U2 x-centers: 22 targets without C, B and D as second targets, and the closing U2', () => {
    const u2 = setOf('xcenter/u2')
    expect(cases(u2)).toHaveLength(24 + 1)
    expect(caseOf(u2, 'C')).toBeUndefined()
    expect(caseOf(u2, 'B2')).toMatchObject({ kind: 'second', letters: 'B', alg: { text: u2.cases.D } })
    expect(caseOf(u2, 'D2')).toMatchObject({ kind: 'second', letters: 'D', alg: { text: u2.cases.B } })
    expect(caseOf(u2, 'parity')).toMatchObject({ kind: 'parity', alg: { text: 'U2' } })
  })

  test('U2 +-centers: 22 targets without B, A and C as second targets, and the closing U2', () => {
    const u2 = setOf('tcenter/u2')
    expect(cases(u2)).toHaveLength(24 + 1)
    expect(caseOf(u2, 'B') ?? caseOf(u2, 'D')).toBeUndefined()
    expect(caseOf(u2, 'A2')).toMatchObject({ kind: 'second', letters: 'A', alg: { text: u2.cases.C } })
    expect(caseOf(u2, 'C2')).toMatchObject({ kind: 'second', letters: 'C', alg: { text: u2.cases.A } })
    expect(caseOf(u2, 'parity')).toMatchObject({ kind: 'parity', alg: { text: 'U2' } })
  })

  test('r2 wings: 22 targets, I and S as second targets, and the parity alg', () => {
    const r2 = setOf('wing/r2')
    expect(cases(r2)).toHaveLength(22 + 2 + 1)
    // A is the helper, which needs nothing.
    expect(caseOf(r2, 'A') ?? caseOf(r2, 'U')).toBeUndefined()
    expect(caseOf(r2, 'I2')).toMatchObject({ kind: 'second', letters: 'I', alg: { text: r2.cases.S } })
    expect(caseOf(r2, 'S2')).toMatchObject({ kind: 'second', letters: 'S', alg: { text: r2.cases.I } })
    expect(caseOf(r2, 'parity')).toMatchObject({ kind: 'parity', alg: { text: r2.parity } })
    // Every case is exactly the 3-cycle of buffer, its alg's target and helper once the r slice is turned back.
    for (const item of cases(r2).filter(({ letters }) => letters)) {
      const target = item.kind === 'second' ? r2.secondTarget![item.letters] : item.letters
      const cycle = [{ type: 'wing' as const, letters: ['U', target, 'A'] }]
      expect(permutesExactly(4, parseMoves(`${item.moves} r2`, 4), cycle), item.key).toBe(true)
    }
  })

  test('every case needs moves and changes the cube', async () => {
    for (const id of ['edge/op', 'corner/op', 'edge/m2', 'corner/orozco', 'edge/3style', 'corner/3style', 'wing/r2', 'xcenter/u2', 'tcenter/u2']) {
      const set = await loadCaseSet(setOf(id))
      const all = cases(set)
      expect(new Set(all.map(({ key }) => key)).size, id).toBe(all.length)
      for (const item of all) {
        expect(item.moves, `${id} ${item.key}`).not.toBe('')
        // The closing U2 is just the turn that the odd number of targets left.
        const leaves = item.kind === 'parity' || item.kind === 'inPlace' ? '' : (set.leaves ?? '')
        const after = applyMoves(solvedCube(set.size), parseMoves(`${item.moves} ${leaves}`, set.size))
        // Not `isSolved`, which only looks at the colours of centers.
        expect([...after.stickers], `${id} ${item.key}`).not.toEqual([...solvedCube(set.size).stickers])
      }
    }
  })

  test('pair sets: all pairs, with flips and twists, and parity', async () => {
    for (const [id, flips] of [['edge/3style', 22], ['corner/3style', 42]] as const) {
      const set = await loadCaseSet(setOf(id))
      expect(cases(set)).toHaveLength(Object.keys(set.cases).length + 1)
      expect(keysOf(set, 'flip')).toHaveLength(flips)
      expect(keysOf(set, 'inPlace')).toEqual([])
      expect(caseOf(set, 'parity')).toMatchObject({ kind: 'parity', letters: '', alg: { text: set.parity } })
    }
  })
})

describe('flips and twists from the lessons', () => {
  const FLIP: Cycle[] = [{ type: 'edge', letters: ['C', 'I'] }, { type: 'edge', letters: ['A', 'Q'] }]

  test.each(['edge/op', 'edge/m2'])('%s: UF and UB are flipped, and nothing else', (id) => {
    expect(keysOf(setOf(id), 'inPlace')).toEqual(['flip'])
    const flip = caseOf(setOf(id), 'flip')!
    expect(flip.inPlace!.pieces).toEqual(['UF', 'UB'])
    expect(permutesExactly(3, parseMoves(flip.moves, 3), FLIP)).toBe(true)
  })

  test.each([['corner/op', 2], ['corner/orozco', 1]] as const)('%s: UFR and UFL are twisted as the name says, and nothing else', (id, count) => {
    const twists = cases(setOf(id)).filter(({ kind }) => kind === 'inPlace')
    expect(twists).toHaveLength(count)
    for (const { inPlace, moves } of twists) {
      expect(inPlace!.pieces).toEqual(['UFR', 'UFL'])
      const after = applyMoves(solvedCube(3), parseMoves(moves, 3))
      const isClockwise = inPlace!.turn === 'clockwise'
      expect(['C', 'D'].map((letter) => pieceStatus(after, 'corner', letter))).toEqual(isClockwise ? ['twisted-cw', 'twisted-ccw'] : ['twisted-ccw', 'twisted-cw'])
      expect([...'ABUVWX'].every((letter) => pieceStatus(after, 'corner', letter) === 'solved')).toBe(true)
      expect(isSolved(after, 'edge')).toBe(true)
    }
    expect(new Set(twists.map(({ inPlace }) => inPlace!.turn)).size).toBe(count)
  })

  test('they are the algs of the tips, in both languages', () => {
    for (const id of ['edge/op', 'edge/m2', 'corner/op', 'corner/orozco'])
      for (const language of ['en', 'bg'] as const) {
        const text = JSON.stringify(getLesson(id, language))
        for (const { alg } of setOf(id).inPlace!) expect(text, `${id} ${language}`).toContain(JSON.stringify(alg))
      }
  })
})

describe('own algs', () => {
  const own = (set: CaseSet, letters: string, text: string): Overrides => {
    const checked = checkAlg(set, letters, text)
    if (!('alg' in checked)) throw new Error(text)
    return new Map<string, CaseAlg>([[overrideId(set, letters), checked.alg]])
  }

  test('are used instead of the ones from the app', () => {
    expect(caseOf(op, 'L', own(op, 'L', 'L Lw2'))).toMatchObject({ isOwn: true, alg: { text: 'L Lw2' } })
    expect(caseOf(op, 'L', own(op, 'L', 'L Lw2'))!.moves).toMatch(/^L Lw2 R U /)
    expect(caseOf(op, 'A', own(op, 'L', 'L Lw2'))).toMatchObject({ isOwn: false })
  })

  test('the second target of M2 follows the own alg of its partner', () => {
    const overrides = own(m2, 'W', 'M U2 M U2 M2 M2')
    expect(caseOf(m2, 'C2', overrides)).toMatchObject({ isOwn: true, alg: { text: 'M U2 M U2 M2 M2' } })
    expect(caseOf(m2, 'C', overrides)).toMatchObject({ isOwn: false })
  })
})

test('3-style by first letter, second letter or both: with flips and twists, without parity', async () => {
  const set = await loadCaseSet(setOf('corner/3style'))
  const all = cases(set)
  const chosen = (first: string, second: string) => chooseCases(all, { ...EVERYTHING, first, second }).map(({ key }) => key)
  expect(chosen('', '')).toHaveLength(all.length)
  const withD = Object.keys(set.cases)
  expect(chosen('D', '').sort()).toEqual(withD.filter((pair) => pair[0] === 'D').sort())
  expect(chosen('', 'D').sort()).toEqual(withD.filter((pair) => pair[1] === 'D').sort())
  // A twist of UFL.
  expect(chosen('D', '')).toContain('DI')
  expect(chosen('D', '')).not.toContain('parity')
  expect(chosen('D', 'G')).toEqual(['DG'])
  // The buffer, and a letter with itself.
  expect(chosen('C', '')).toEqual([])
  expect(chosen('D', 'D')).toEqual([])
})

describe('Orozco by 1st target, 2nd target or both', () => {
  const LETTERS = [...'ADEFGHIKLNOPQRSTUVWX']
  const chosen = (target: TargetChoice, overrides = none) => chooseCases(cases(orozco, overrides), { ...EVERYTHING, target })

  test('20 letters each, without B; the twist with the 1st targets', () => {
    const second = LETTERS.map((letter) => `${letter}2`)
    expect(chosen('first').map(({ key }) => key).sort()).toEqual([...LETTERS, 'twist-clockwise'].sort())
    expect(chosen('second').map(({ key }) => key).sort()).toEqual([...second].sort())
    expect(chosen('both').map(({ key }) => key).sort()).toEqual([...LETTERS, ...second, 'twist-clockwise'].sort())
  })

  test('the moves on the cards are right, also with own algs', () => {
    // An insert, a whole alg that is not an insert, and one for a special target.
    const overrides: Overrides = new Map(
      [['T', "D R D' R'"], ['G', "[U, R' D R]"], ['D', "[L: [R D2 R', U']]"]].map(([letter, text]) => {
        const checked = checkAlg(orozco, letter, text)
        if (!('alg' in checked)) throw new Error(text)
        return [overrideId(orozco, letter), checked.alg]
      }),
    )
    for (const algs of [none, overrides]) {
      const first = chosen('first', algs).filter(({ letters }) => letters)
      const second = chosen('second', algs)
      expect(first.filter(({ isOwn }) => isOwn)).toHaveLength(algs.size)
      expect(second.filter(({ isOwn }) => isOwn)).toHaveLength(algs.size)
      expect(first.some(({ isBackwards }) => isBackwards)).toBe(false)
      expect(second.every(({ isBackwards }) => isBackwards)).toBe(true)
      const does = (moves: string, ...cycles: string[]) =>
        permutesExactly(3, parseMoves(moves, 3), cycles.map((letters) => ({ type: 'corner', letters: [...letters] })))
      for (const { letters, moves } of first) {
        // N and Q turn UBR, where the helper is, and the buffer the other way.
        const cycles = { N: ['NBQ', 'CJM'], Q: ['QBN', 'CMJ'] }[letters] ?? [`C${letters}B`]
        expect(does(moves, ...cycles), letters).toBe(true)
      }
      for (const { letters, moves } of second) {
        const cycles = { N: ['QBN', 'MJC'], Q: ['NBQ', 'JMC'] }[letters] ?? [`CB${letters}`]
        expect(does(moves, ...cycles), `${letters} as 2nd`).toBe(true)
      }
      // Two cards, one after the other, are a pair.
      for (const one of first)
        for (const two of second) {
          if ([...'BNQ'].includes(one.letters) || [...'BNQ'].includes(two.letters)) continue
          if (pieceOf(one.letters) === pieceOf(two.letters)) continue
          expect(does(`${one.moves} ${two.moves}`, `C${one.letters}${two.letters}`), one.letters + two.letters).toBe(true)
        }
    }
  })

  test('only Orozco has the choice, and an address can only choose what there is', () => {
    const read = (id: string, search: string) => readChoice(setOf(id), new URLSearchParams(search))
    expect(['edge/op', 'corner/op', 'edge/m2', 'edge/3style', 'corner/3style', 'wing/r2', 'xcenter/u2', 'tcenter/u2'].some((id) => hasTargetChoice(setOf(id)))).toBe(false)
    expect(read('corner/orozco', 'target=second')).toEqual({ ...EVERYTHING, target: 'second' })
    for (const search of ['', 'target=', 'target=both', 'target=SECOND', 'target=third', 'first=C&second=D', 'mode=drill&weak=1'])
      expect(read('corner/orozco', search), search).toEqual(EVERYTHING)
    expect(read('edge/m2', 'target=second&first=Z')).toEqual(EVERYTHING)
    expect(read('corner/3style', 'target=second&first=D')).toEqual({ ...EVERYTHING, first: 'D' })
    expect(drillPath(orozco, { ...EVERYTHING, target: 'first' })).toBe('/train/corner/orozco/session?target=first')
    expect(drillPath(orozco, EVERYTHING)).toBe('/train/corner/orozco/session')
    expect(drillPath(m2, { ...EVERYTHING, target: 'first' })).toBe('/train/edge/m2')
  })
})

describe('rounds', () => {
  const play = (keys: string[], rounds: number) => {
    const shown: string[] = []
    for (let i = 0; i < rounds; i++) shown.push(...newRound(keys, shown.at(-1)))
    return shown
  }

  test.each([2, 3, 25])('%i cases: each once a round, and never twice in a row, also across rounds', (count) => {
    const keys = Array.from({ length: count }, (_, i) => `c${i}`)
    const shown = play(keys, 200)
    for (let i = 0; i < 200; i++) expect(shown.slice(i * count, (i + 1) * count).sort()).toEqual([...keys].sort())
    expect(shown.some((key, i) => key === shown[i - 1])).toBe(false)
  })

  test('a single case comes again and again, and the order is random', () => {
    expect(play(['a'], 3)).toEqual(['a', 'a', 'a'])
    const orders = new Set(Array.from({ length: 200 }, () => newRound(['a', 'b', 'c']).join('')))
    expect(orders.size).toBe(6)
  })

  test('the last case can come at any later place of the next round', () => {
    const places = new Set(Array.from({ length: 200 }, () => newRound(['a', 'b', 'c', 'd'], 'a').indexOf('a')))
    expect([...places].sort()).toEqual([1, 2, 3])
  })
})

describe('the way back', () => {
  const shown = ({ order, at }: Walk) => order[at]
  /** Goes on until `count` cases were seen, sometimes some steps back and on again. Returns them in the order of the first look. */
  const wander = (keys: string[], count: number) => {
    let walk = startWalk(keys)
    const seen = [shown(walk)]
    while (seen.length < count) {
      const steps = Math.random() < 0.3 ? Math.floor(Math.random() * 2 * keys.length) : 0
      const from = walk.at
      for (let i = 0; i < steps; i++) {
        walk = goBack(walk)
        expect(shown(walk)).toBe(seen[Math.max(0, from - i - 1)])
      }
      while (walk.at < from) {
        walk = goNext(walk, keys)
        expect(shown(walk)).toBe(seen[walk.at])
      }
      walk = goNext(walk, keys)
      seen.push(shown(walk))
    }
    return seen
  }

  test.each([2, 3, 27])('%i cases: each once a round and never twice in a row, also after going back into earlier rounds', (count) => {
    const keys = Array.from({ length: count }, (_, i) => `c${i}`)
    const seen = wander(keys, 40 * count)
    for (let i = 0; i < 40; i++) expect(seen.slice(i * count, (i + 1) * count).sort()).toEqual([...keys].sort())
    expect(seen.some((key, i) => key === seen[i - 1])).toBe(false)
  })

  test('back and on over the place where a round was shuffled shows the same cases and does not shuffle again', () => {
    const keys = ['a', 'b', 'c', 'd']
    let walk = startWalk(keys)
    for (let i = 0; i < 5; i++) walk = goNext(walk, keys)
    const { order } = walk
    expect(walk.at).toBe(5)
    expect(order).toHaveLength(8)
    for (let i = 0; i < 4; i++) walk = goBack(walk)
    expect(walk.at).toBe(1)
    for (let i = 0; i < 6; i++) walk = goNext(walk, keys)
    expect(walk).toMatchObject({ at: 7, order })
  })

  test('ends at the first case, and works with a single one', () => {
    const start = startWalk(['a'])
    expect(goBack(start)).toBe(start)
    const later = goNext(goNext(start, ['a']), ['a'])
    expect([later.at, shown(later)]).toEqual([2, 'a'])
    expect(goBack(goBack(goBack(later))).at).toBe(0)
  })

  test('remembers at which places the alg was open, not for which cases', () => {
    const keys = ['a']
    const opened = goNext(openAlg(startWalk(keys)), keys)
    expect(opened.opened.has(opened.at)).toBe(false)
    const back = goBack(opened)
    expect(back.opened.has(back.at)).toBe(true)
  })
})
