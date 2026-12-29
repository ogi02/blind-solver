// Finds the pairs of a set by what is typed, in the user's letters, or says why there is none (#128).
import { fromDisplay, METHODS, pieceName, type LetterScheme } from '../cube'
import type { CaseSet } from '../methods/cases.ts'

export const bufferOf = (set: CaseSet) => METHODS[set.type].find(({ id }) => id === set.method)!.buffer

const firstTwo = (text: string) => [...text].slice(0, 2).join('')
/** What the field keeps of a text that is typed or pasted, such as "B F". */
export const cutTyped = (text: string) => firstTwo(text.replace(/\s/g, ''))
/** What was typed, or stands in the address, as it is compared: at most two capitals. */
export const readTyped = (text: string) => firstTwo(cutTyped(text).toUpperCase())

export type Found =
  | { pairs: string[] }
  /** `letter` is the one on the buffer piece, in the user's letters. */
  | { problem: 'unknown' | 'double' | 'buffer'; letter?: string }

/** `typed` is one or two letters. The pairs are in Speffz letters. */
export function findPairs(set: CaseSet, typed: string, scheme: LetterScheme): Found {
  if (![...typed].every((letter) => scheme.includes(letter))) return { problem: 'unknown' }
  const pieceOf = (letter: string) => pieceName(set.size, set.type, letter)
  const onBuffer = [...typed].find((letter) => pieceOf(fromDisplay(letter, scheme)) === pieceOf(bufferOf(set)))
  if (onBuffer) return { problem: 'buffer', letter: onBuffer }
  if (typed[0] === typed[1]) return { problem: 'double' }
  const start = fromDisplay(typed, scheme)
  return { pairs: Object.keys(set.cases).filter((pair) => pair.startsWith(start)) }
}
