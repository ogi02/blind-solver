import { expect, test } from 'vitest'
import { invert, parseMoves, permutesExactly, SPEFFZ, stickerName, type Cycle } from '../cube'
import { Database } from '../data/db'
import { checkAlg, defaultAlg, findCaseSet, readOverrides, revertOverride, saveOverride, targetMoves, wholeAlg } from './cases'

const orozco = findCaseSet('corner', 'orozco')!
const targets = Object.keys(orozco.cases)
const pieceOf = (letter: string) => [...stickerName(3, 'corner', letter)].sort().join('')
const corners = (...cycles: string[]): Cycle[] => cycles.map((letters) => ({ type: 'corner', letters: [...letters] }))
const pair = (first: string, second: string) => [targetMoves(orozco, first, 0), targetMoves(orozco, second, 1)].flat()

test('21 targets, each with an alg that brings the buffer piece there and the target to UBR', () => {
  expect(targets.join('')).toBe(SPEFFZ.replace(/[CJM]/g, ''))
  for (const letter of targets) {
    const { text, isSetup } = defaultAlg(orozco, letter)
    // Without an insert, UBR passes as a whole alg too: both do nothing.
    expect(checkAlg(orozco, letter, text), letter).toEqual({ alg: { text, isSetup: isSetup && letter !== 'B' } })
    if (!'BNQ'.includes(letter)) expect(permutesExactly(3, wholeAlg(orozco, { text, isSetup }), corners(`C${letter}B`)), letter).toBe(true)
  }
  // Only the U layer next to the buffer and UBR is special, and UBR itself.
  expect(targets.filter((letter) => !defaultAlg(orozco, letter).isSetup).join('')).toBe('ADEFINQR')
})

test('every two targets make exactly their cycle', () => {
  let pairs = 0
  for (const first of targets)
    for (const second of targets) {
      if (first === second) continue
      const moves = pair(first, second)
      if (pieceOf(first) === pieceOf(second)) {
        // One corner turns in its place, and the buffer the other way.
        const [third] = [...SPEFFZ].filter((letter) => pieceOf(letter) === pieceOf(first) && letter !== first && letter !== second)
        const ways = ['CJM', 'CMJ'].filter((buffer) => permutesExactly(3, moves, corners(`${first}${second}${third}`, buffer)))
        expect(ways, `${first}${second}`).toHaveLength(1)
      } else expect(permutesExactly(3, moves, corners(`C${first}${second}`)), `${first}${second}`).toBe(true)
      pairs++
    }
  expect(pairs).toBe(21 * 20)
})

test('the second target of a pair is the first one backwards, and the U turns between them cancel', () => {
  expect(targetMoves(orozco, 'H', 1)).toEqual(invert(wholeAlg(orozco, defaultAlg(orozco, 'H'))))
  expect(wholeAlg(orozco, defaultAlg(orozco, 'H'))).toEqual(parseMoves("R D' R' U' R D R' U", 3))
  expect(pair('H', 'L')).toEqual(parseMoves("R D' R' U' R D R' U U' R D2 R' U R D2 R'", 3))
  // UBR needs nothing, in either place.
  expect(wholeAlg(orozco, defaultAlg(orozco, 'B'))).toEqual([])
})

test('own algs: inserts, whole algs, and the second target instead of the first', () => {
  expect(checkAlg(orozco, 'H', "R D' R'")).toEqual({ alg: { text: "R D' R'", isSetup: true } })
  expect(checkAlg(orozco, 'G', "[U, R' D R]")).toEqual({ alg: { text: "[U, R' D R]", isSetup: false } })
  expect(checkAlg(orozco, 'D', "[L: [R D2 R', U']]")).toMatchObject({ alg: { isSetup: false } })
  expect(checkAlg(orozco, 'H', "[U', R D' R']")).toEqual({ error: 'wrong' })
  // An insert that moves another piece of the U layer.
  expect(checkAlg(orozco, 'D', 'L')).toEqual({ error: 'wrong' })
  expect(checkAlg(orozco, 'N', "[R' D R D' R' D R, U]")).toEqual({ error: 'wrong' })
})

test('own algs are saved, read and reverted', async () => {
  const database = new Database('orozco')
  await saveOverride(database, orozco, 'T', { text: "D R D' R'", isSetup: true })
  expect([...(await readOverrides(database, orozco))]).toEqual([['corner/orozco/T', { text: "D R D' R'", isSetup: true }]])
  await revertOverride(database, orozco, 'T')
  expect((await readOverrides(database, orozco)).size).toBe(0)
})
