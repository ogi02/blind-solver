// Letter pairs and their words. A pair is written in the user's own letters: "cat" belongs to
// the letters C and T, wherever they are on the cube.
import { db, type Database } from '../data/db.ts'
import { createLive } from '../data/live.ts'

export const MAX_WORD = 60
export const MAX_NOTE = 500

export type Pair = {
  word: string
  note: string
  /** When this word was given to the pair. Its flashcard starts over whenever this changes. */
  wordAt: number
}
export type Pairs = ReadonlyMap<string, Pair>

/** Trims, and turns line breaks and repeated spaces into one space. */
export const cleanWord = (word: string) => word.trim().replace(/\s+/g, ' ')

function parsePair(data: unknown): Pair | null {
  if (typeof data !== 'object' || data === null) return null
  const { word, note, wordAt } = data as Record<string, unknown>
  if (typeof word !== 'string' || !cleanWord(word)) return null
  return {
    word: cleanWord(word),
    note: typeof note === 'string' ? note : '',
    wordAt: typeof wordAt === 'number' ? wordAt : 0,
  }
}

export async function readPairs(database: Database): Promise<Pairs> {
  const pairs = new Map<string, Pair>()
  for (const { id, data } of await database.list('pair')) {
    const pair = parsePair(data)
    if (pair) pairs.set(id, pair)
  }
  return pairs
}

/** `null` until they are loaded. */
export const usePairs = createLive(() => readPairs(db))

/** Saves words and notes. A pair that keeps its word also keeps its flashcard. */
export async function savePairs(
  database: Database,
  entries: readonly { pair: string; word: string; note: string }[],
): Promise<void> {
  const now = Date.now()
  await database.transaction('rw', database.records, async () => {
    const existing = await readPairs(database)
    await database.save(
      'pair',
      entries.map(({ pair, word, note }) => {
        const before = existing.get(pair)
        const cleaned = cleanWord(word)
        if (!cleaned) throw new RangeError(`No word for ${pair}`)
        // Always a new number, even if the device's clock went back.
        const wordAt = before?.word === cleaned ? before.wordAt : Math.max(now, (before?.wordAt ?? 0) + 1)
        return { id: pair, data: { word: cleaned, note: note.trim(), wordAt } satisfies Pair }
      }),
    )
  })
}

export const clearPair = (database: Database, pair: string) => database.remove('pair', [pair])

/** All pairs in alphabetical order, one group per first letter. */
export function pairSections(letters: string): { letter: string; pairs: string[] }[] {
  const sorted = [...letters].sort()
  return sorted.map((letter) => ({ letter, pairs: sorted.map((second) => letter + second) }))
}

export const isDouble = (pair: string) => pair[0] === pair[1]
/** Doubles such as AA hardly ever come up, so they do not count towards the progress. */
export const PAIRS_TO_FILL = 24 * 23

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
