import i18n from 'i18next'
import { expect, test } from 'vitest'
import { SPEFFZ } from '../cube'
import { changedPositions, changeLetter, hiddenWords, lettersSummary, resetLetter } from './letters'

const Z_FOR_X = SPEFFZ.replace('X', 'Z')

test('a free letter changes one position', () => {
  expect(changeLetter(SPEFFZ, 23, 'Z')).toEqual({ letters: Z_FOR_X, also: null })
  expect(changedPositions(Z_FOR_X)).toEqual([23])
})

test('a letter in use swaps, and says which other position changed', () => {
  const change = changeLetter(SPEFFZ, 0, 'C')
  expect(change.letters.slice(0, 4)).toBe('CBAD')
  expect(change.also).toBe(2)
  expect(changedPositions(change.letters)).toEqual([0, 2])
  // Its own letter changes nothing.
  expect(changeLetter(SPEFFZ, 4, 'E')).toEqual({ letters: SPEFFZ, also: null })
})

test('resetting one letter can change a second one', () => {
  expect(resetLetter(Z_FOR_X, 23)).toEqual({ letters: SPEFFZ, also: null })
  // A has K, and K has A.
  const swapped = changeLetter(SPEFFZ, 0, 'K').letters
  expect(resetLetter(swapped, 0)).toEqual({ letters: SPEFFZ, also: 10 })
  // A has Z, and X has A: giving A back takes it from X, which gets Z again.
  const moved = changeLetter(Z_FOR_X, 0, 'Z').letters
  expect(moved[0] + moved[23]).toBe('ZA')
  expect(resetLetter(moved, 0)).toEqual({ letters: Z_FOR_X, also: 23 })
})

test('counts the filled-in words that new letters hide, and that come back', () => {
  const filled = ['AB', 'AX', 'XX', 'ZB', 'AZ']
  expect(hiddenWords(SPEFFZ, Z_FOR_X, filled)).toBe(2)
  expect(hiddenWords(Z_FOR_X, SPEFFZ, filled)).toBe(2)
  // A swap keeps the same letters in use.
  expect(hiddenWords(SPEFFZ, changeLetter(SPEFFZ, 0, 'C').letters, filled)).toBe(0)
})

test('says how many letters differ from Speffz', () => {
  const t = i18n.getFixedT('en')
  expect(lettersSummary(t, SPEFFZ)).toBe('Speffz')
  expect(lettersSummary(t, Z_FOR_X)).toBe('Speffz, 1 letter changed')
})
