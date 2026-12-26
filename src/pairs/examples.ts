// Example words and sounds for the guides, in English in every language. They fit the letters, not the stickers, so a
// pair with changed letters has none.
import { toDisplay } from '../cube'

const WORDS: Readonly<Record<string, string>> = {
  DP: 'dolphin',
  IV: 'ivy',
  JQ: 'jack and queen',
  KI: 'kiwi',
  LN: 'lion',
  SH: 'sheep',
  XL: 'extra large shirt',
  XQ: 'x-ray of a queen',
}
const SOUNDS: Readonly<Record<string, string>> = { DP: 'dip', KI: 'key', LN: 'lan', SH: 'shh', XQ: 'ex-queue' }

/** A memo in pairs. An odd one ends with a single letter. */
export const pairsOf = (memo: string): string[] => memo.replaceAll(' ', '').match(/..?/g) ?? []

const forUnchanged = (examples: Readonly<Record<string, string>>) => (pair: string, letters: string) =>
  toDisplay(pair, letters) === pair ? examples[pair] : undefined
/** For a pair of Speffz letters. `letters` is the user's scheme. */
export const exampleWord = forUnchanged(WORDS)
export const exampleSound = forUnchanged(SOUNDS)
