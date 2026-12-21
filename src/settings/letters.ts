// Changing the display letters, one at a time, starting from Speffz.
import type { TFunction } from 'i18next'
import { SPEFFZ } from '../cube'
import { isPairOf } from '../pairs/pairs.ts'
import { setLetter } from './schema.ts'

export type LetterChange = {
  letters: string
  /** The other position whose letter changed with it, because the two swapped. */
  also: number | null
}

/** Gives the position at `index` a new letter. If another position has it, the two swap. */
export function changeLetter(letters: string, index: number, letter: string): LetterChange {
  const other = letters.indexOf(letter)
  return { letters: setLetter(letters, index, letter), also: other >= 0 && other !== index ? other : null }
}

/** Gives a position its Speffz letter back, which can change a second position. */
export const resetLetter = (letters: string, index: number) => changeLetter(letters, index, SPEFFZ[index])

/** The positions whose letter is not the Speffz one. */
export const changedPositions = (letters: string) => [...letters].flatMap((letter, index) => (letter === SPEFFZ[index] ? [] : [index]))

/**
 * Filled-in pairs that the new letters hide. Their words and flashcards are kept, and come back with
 * their progress when the letters are used again.
 */
export const hiddenWords = (before: string, after: string, filled: Iterable<string>) =>
  [...filled].filter((pair) => isPairOf(before, pair) && !isPairOf(after, pair)).length

/** "Speffz", or how many letters differ from it. */
export function lettersSummary(t: TFunction, letters: string) {
  const count = changedPositions(letters).length
  return count === 0 ? t('letters.speffz') : t('letters.summary', { count })
}
