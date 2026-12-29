// @vitest-environment node
import { beforeAll, describe, expect, test } from 'vitest'
import { pieceName, SPEFFZ, toDisplay } from '../cube'
import { findCaseSet, loadAllCaseSets } from '../methods/cases'
import { bufferOf, cutTyped, findPairs, readTyped } from './findPair'

beforeAll(loadAllCaseSets)

/** Every letter means another sticker than in Speffz, and X is not used. */
const OWN = 'ZWVUTSRQPONMLKJIHGFEDCBA'
const CYRILLIC_B = 'В'

test('what is typed is read as at most two capitals', () => {
  expect(['bf', ' b f ', 'B', '', ' ', 'bfg', 'б1'].map(readTyped)).toEqual(['BF', 'BF', 'B', '', '', 'BF', 'Б1'])
})

test('the field keeps two letters as they were typed, without spaces', () => {
  expect(['b f', ' B\tF\n', 'bfg', 'B ', ' ', 'я', 'яб г'].map(cutTyped)).toEqual(['bf', 'BF', 'bf', 'B', '', 'я', 'яб'])
})

describe.each([['edge', 'UF', 'CI'], ['corner', 'UFR', 'CJM']])('3-style %s', (type, buffer, onBuffer) => {
  const set = findCaseSet(type, '3style')!

  test.each([['Speffz', SPEFFZ], ['own letters', OWN]])('every pair is found, or it is said why there is none: %s', (_, scheme) => {
    expect(pieceName(set.size, set.type, bufferOf(set))).toBe(buffer)
    const targets = [...SPEFFZ].filter((letter) => !onBuffer.includes(letter))
    for (const first of SPEFFZ) {
      const one = toDisplay(first, scheme)
      if (onBuffer.includes(first)) expect(findPairs(set, one, scheme)).toEqual({ problem: 'buffer', letter: one })
      else expect(findPairs(set, one, scheme)).toEqual({ pairs: expect.arrayContaining(targets.filter((second) => second !== first).map((second) => first + second)) })
      for (const second of SPEFFZ) {
        const typed = toDisplay(first + second, scheme)
        const wrong = [...(first + second)].find((letter) => onBuffer.includes(letter))
        expect(findPairs(set, typed, scheme), typed).toEqual(
          wrong ? { problem: 'buffer', letter: toDisplay(wrong, scheme) } : first === second ? { problem: 'double' } : { pairs: [first + second] },
        )
      }
    }
  })

  test('letters that are not in the scheme come before everything else', () => {
    const inBuffer = toDisplay('C', OWN)
    for (const typed of ['X', 'XX', `${inBuffer}X`, `X${inBuffer}`, `A${CYRILLIC_B}`, CYRILLIC_B, '1', 'A-'])
      expect(findPairs(set, typed, OWN), typed).toEqual({ problem: 'unknown' })
  })
})
