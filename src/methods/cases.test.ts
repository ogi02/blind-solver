import { beforeEach, expect, test } from 'vitest'
import { AlgError, displayAlg, SPEFFZ } from '../cube'
import { Database } from '../data/db'
import { checkAlg, defaultAlg, findCaseSet, readOverrides, removeInvalidOverrides, revertOverride, saveOverride } from './cases'

const edges = findCaseSet('edge', 'op')!
const corners = findCaseSet('corner', 'op')!

let database: Database
let count = 0
beforeEach(() => {
  database = new Database(`cases-${count++}`)
})

test('every target has a setup that swaps it with the buffer, and nothing more', () => {
  expect(Object.keys(edges.cases).join('')).toBe(SPEFFZ.replace(/[BM]/g, ''))
  expect(Object.keys(corners.cases).join('')).toBe(SPEFFZ.replace(/[AER]/g, ''))
  for (const set of [edges, corners])
    for (const letter of Object.keys(set.cases))
      expect(checkAlg(set, letter, defaultAlg(set, letter).text), `${set.id} ${letter}`).toHaveProperty('alg')
})

test('accepts other setups and whole algs, and says what is wrong', () => {
  expect(checkAlg(edges, 'L', " L Lw2  ")).toEqual({ alg: { text: 'L Lw2', isSetup: true } })
  expect(checkAlg(edges, 'C', "R U R' F' R U R' U' R' F R2 U' R' U'")).toMatchObject({ alg: { isSetup: false } })
  expect(checkAlg(edges, 'C', "RUR'F'RUR'U'R'FR2U'R'U'")).toMatchObject({ alg: { text: "R U R' F' R U R' U' R' F R2 U' R' U'" } })
  expect(checkAlg(edges, 'I', "[M':R'U2RUR'U2LU'RUL']")).toMatchObject({ alg: { text: "[M': R' U2 R U R' U2 L U' R U L']" } })
  // The other sticker of the same edge.
  expect(checkAlg(edges, 'L', 'L')).toEqual({ error: 'wrong' })
  expect(checkAlg(edges, 'L', '')).toEqual({ error: 'wrong' })
  expect(checkAlg(edges, 'D', '')).toEqual({ alg: { text: '', isSetup: true } })
  const broken = checkAlg(edges, 'L', 'L Q')
  expect('error' in broken && broken.error).toBeInstanceOf(AlgError)
})

test('own algs are saved, checked when read, and reverted', async () => {
  await saveOverride(database, edges, 'L', { text: 'L Lw2', isSetup: true })
  await database.save('alg', [
    { id: 'edge/op/D', data: { text: 'R' } },
    { id: 'edge/op/B', data: { text: '' } },
    { id: 'edge/unknown/A', data: { text: 'R' } },
    { id: 'edge/op/A', data: null },
  ])
  expect([...(await readOverrides(database, edges))]).toEqual([['edge/op/L', { text: 'L Lw2', isSetup: true }]])
  await revertOverride(database, edges, 'L')
  expect((await readOverrides(database, edges)).size).toBe(0)
})

test('OP corners: the buffer is E, swapped with V, and the setups are the chosen ones (#47)', () => {
  expect(corners.effect('V')[0]).toEqual({ type: 'corner', letters: ['E', 'V'] })
  expect(defaultAlg(corners, 'V').text).toBe('')
  const chosen = { C: 'F2 D', K: "F' R'", L: "F2 R'", O: 'R2 F', P: 'R F' }
  for (const [letter, setup] of Object.entries(chosen)) expect(defaultAlg(corners, letter).text, letter).toBe(setup)
})

test('own OP corner algs from the old buffer are deleted, valid ones stay', async () => {
  await database.save('alg', [
    // Brought C to P, for the buffer A.
    { id: 'corner/op/C', data: { text: 'F' } },
    { id: 'corner/op/K', data: { text: "R' D'" } },
    { id: 'corner/op/V', data: { text: "D' F'" } },
    { id: 'edge/op/L', data: { text: 'L Lw2' } },
  ])
  await removeInvalidOverrides(database, ['corner/op'])
  expect((await database.list('alg')).map(({ id }) => id).sort()).toEqual(['corner/op/K', 'edge/op/L'])
  expect((await database.records.get(['alg', 'corner/op/C']))?.deleted).toBe(true)
})

test('in r style, the algs of the big cubes look just as they are stored', () => {
  for (const set of [findCaseSet('xcenter', 'u2')!, findCaseSet('tcenter', 'u2')!, findCaseSet('wing', 'r2')!]) {
    const texts = [...Object.values(set.cases), set.swap?.alg ?? '', set.parity ?? '']
    for (const text of texts) expect(displayAlg(text, set.size, 'r'), set.id).toBe(text)
    expect(texts.some((text) => displayAlg(text, set.size, '2R') !== text), set.id).toBe(true)
  }
})
