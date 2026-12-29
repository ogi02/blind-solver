// Letter pairs and their words. A pair is written in the user's own letters: "cat" belongs to
// the letters C and T, wherever they are on the cube.
import { db, type Database } from '../data/db.ts'
import { createLive } from '../data/live.ts'
import { changeWithUndo } from '../data/undo.ts'

export const MAX_WORD = 60
export const MAX_NOTE = 500

export type Pair = {
  word: string
  note: string
  /** When the user last saved the pair. Undoing an import does not count: see `undoChange`. */
  changedAt: number
}
export type Pairs = ReadonlyMap<string, Pair>

/** Trims, and turns line breaks and repeated spaces into one space. */
export const cleanWord = (word: string) => word.trim().replace(/\s+/g, ' ')

function parsePair(data: unknown, changedAt: number): Pair | null {
  if (typeof data !== 'object' || data === null) return null
  const { word, note, savedAt } = data as Record<string, unknown>
  if (typeof word !== 'string' || !cleanWord(word)) return null
  return { word: cleanWord(word), note: typeof note === 'string' ? note : '', changedAt: Number.isSafeInteger(savedAt) ? (savedAt as number) : changedAt }
}

export async function readPairs(database: Database): Promise<Pairs> {
  const pairs = new Map<string, Pair>()
  for (const { id, data, updatedAt } of await database.list('pair')) {
    const pair = parsePair(data, updatedAt)
    if (pair) pairs.set(id, pair)
  }
  return pairs
}

/** `null` until they are loaded. */
export const usePairs = createLive(() => readPairs(db))

type Entry = { pair: string; word: string; note: string }

const toRecords = (entries: readonly Entry[]) =>
  entries.map(({ pair, word, note }) => {
    if (!cleanWord(word)) throw new RangeError(`No word for ${pair}`)
    return { id: pair, data: { word: cleanWord(word), note: note.trim() } }
  })

export async function savePairs(database: Database, entries: readonly Entry[]): Promise<void> {
  await database.save('pair', toRecords(entries))
}

/** Like `savePairs`, but can be taken back. */
export const importPairs = async (database: Database, entries: readonly Entry[]) => changeWithUndo(database, 'pair', toRecords(entries))

export const clearPair = (database: Database, pair: string) => database.remove('pair', [pair])

/** All pairs in alphabetical order, one group per first letter. */
export function pairSections(letters: string): { letter: string; pairs: string[] }[] {
  const sorted = [...letters].sort()
  return sorted.map((letter) => ({ letter, pairs: sorted.map((second) => letter + second) }))
}

export const isDouble = (pair: string) => pair[0] === pair[1]
/** Doubles such as AA hardly ever come up, so they do not count towards the progress. */
export const PAIRS_TO_FILL = 24 * 23

/** The next pair without a word, in alphabetical order and around the end, or `null` when no other one is empty. */
export function nextEmpty(letters: string, pairs: Pairs, pair: string): string | null {
  const all = pairSections(letters).flatMap((section) => section.pairs)
  const start = all.indexOf(pair) + 1
  const others = [...all.slice(start), ...all.slice(0, start)]
  return others.find((other) => other !== pair && !isDouble(other) && !pairs.has(other)) ?? null
}

export const isPairOf = (letters: string, pair: string) =>
  pair.length === 2 && [...pair].every((letter) => letters.includes(letter))

export function countFilled(letters: string, pairs: Pairs): number {
  return [...pairs.keys()].filter((pair) => isPairOf(letters, pair) && !isDouble(pair)).length
}

/** The exact pair first, then pairs that start with the letter, then words that contain the text. */
export function searchPairs(letters: string, pairs: Pairs, query: string): string[] {
  const text = cleanWord(query).toLowerCase()
  if (!text) return []
  const typed = text.toUpperCase()
  const all = pairSections(letters).flatMap((section) => section.pairs)
  const byLetters = typed.length <= 2 ? all.filter((pair) => pair.startsWith(typed)) : []
  const byWord = all.filter((pair) => pairs.get(pair)?.word.toLowerCase().includes(text))
  return [...new Set([...byLetters, ...byWord])]
}

/** Other pairs with the same word. */
export function alsoUsedBy(letters: string, pairs: Pairs, pair: string, word: string): string[] {
  const text = cleanWord(word).toLowerCase()
  if (!text) return []
  return [...pairs]
    .filter(([other, { word: used }]) => other !== pair && isPairOf(letters, other) && used.toLowerCase() === text)
    .map(([other]) => other)
    .sort()
}
