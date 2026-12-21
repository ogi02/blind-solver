// Words for a letter pair, by sound: "BK" gives bike, book and back.
// The list is made by scripts/words.mjs, best words first.

type Word = {
  word: string
  /** Second letters that this word sounds like: its next consonant and its first vowel. */
  heard: string
  /** Second letters that are only written. */
  seen: string
}
export type WordList = {
  words: readonly Word[]
  adjectives: readonly string[]
  /** Nouns that can follow an adjective. */
  nouns: readonly string[]
}

const MAX_PHRASES = 24

/** The first line has the adjectives; the others are "word,heard,seen,n", or a two-word expression. */
export function parseWords(text: string): WordList {
  const [adjectives, ...lines] = text.trim().split('\n')
  const rows = lines.map((line) => line.split(','))
  return {
    adjectives: adjectives.split(' '),
    words: rows.map(([word, heard = '', seen = '']) => ({ word, heard, seen })),
    nouns: rows.filter((row) => row[3] === 'n').map(([word]) => word),
  }
}

/** Phrases such as "black knight", with a different adjective each time. */
function phrases({ adjectives, nouns }: WordList, first: string, second: string): string[] {
  const starts = adjectives.filter((word) => word[0] === first)
  const ends = nouns.filter((word) => word[0] === second)
  const found: string[] = []
  for (let shift = 0; shift < ends.length; shift++) {
    for (let i = 0; i < starts.length; i++) {
      if (found.length === MAX_PHRASES) return found
      found.push(`${starts[i]} ${ends[(i + shift) % ends.length]}`)
    }
  }
  return found
}

/**
 * All ideas for a pair, best first: words that sound like it, words that are written like it,
 * two-word expressions, made-up phrases, and then words with the second letter anywhere.
 */
export function findIdeas(list: WordList, pair: string): string[] {
  const [first, second] = pair.toLowerCase()
  const heard: string[] = []
  const written: string[] = []
  const expressions: string[] = []
  const contained: string[] = []
  for (const { word, heard: sounds, seen } of list.words) {
    if (word[0] !== first) {
      // Hardly any word starts with X, but "exit" sounds like it.
      if (first === 'x' && word.startsWith('ex') && word.includes(second, 2)) contained.push(word)
    } else if (word.includes(' ')) {
      if (word.split(' ')[1][0] === second) expressions.push(word)
    } else if (sounds.includes(pair[1])) heard.push(word)
    else if (seen.includes(pair[1])) written.push(word)
    else if (word.includes(second, 1)) contained.push(word)
  }
  // Few words start with X, and only the xylophone can end a phrase with it.
  const isRare = first === 'x' || second === 'x'
  const made = phrases(list, first, second)
  return [...new Set([...heard, ...written, ...expressions, ...(isRare ? [...contained, ...made] : [...made, ...contained])])]
}
