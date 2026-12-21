// Reading pasted lists and CSV files of letter pairs, and writing them.
import { SPEFFZ, toDisplay } from '../cube'
import { cleanWord, MAX_NOTE, MAX_WORD, type Pair, type Pairs } from './pairs.ts'

export type Problem =
  | { reason: 'not-a-pair' | 'no-word' | 'too-long' | 'cyrillic' }
  | { reason: 'unknown-letter'; letter: string }
  /** The letter exists in Speffz, but the user has replaced it. */
  | { reason: 'replaced-letter'; letter: string; instead: string }
  | { reason: 'repeated'; pair: string }

export type ImportRow = { pair: string; word: string; note: string }
export type Preview = {
  added: ImportRow[]
  changed: (ImportRow & { before: Pair })[]
  unchanged: number
  /** Rows that are left out. */
  problems: ({ line: string } & Problem)[]
}

type Row = { line: string; pair: string; word: string; note: string | null }

/** Splits "AB word", "AB, word, note" and quoted CSV, where quotes may contain separators and line breaks. */
function readRows(text: string): Row[] {
  const rows: Row[] = []
  let at = text.startsWith('\uFEFF') ? 1 : 0

  /** Reads up to one of the `ends`, which is left for the caller. */
  const readField = (ends: RegExp) => {
    while (text[at] === ' ') at++
    let field = ''
    if (text[at] === '"') {
      at++
      while (at < text.length) {
        if (text[at] === '"') {
          if (text[at + 1] !== '"') break
          at++
        }
        field += text[at++]
      }
      at++
    }
    while (at < text.length && !ends.test(text[at])) field += text[at++]
    return field.trim()
  }

  while (at < text.length) {
    const start = at
    const pair = readField(/[\s,;:=–—-]/)
    // "AB , word" is separated by the comma, not by the space.
    while (text[at] === ' ') at++
    const fields: string[] = []
    if (/[,;\t]/.test(text[at] ?? '')) {
      const separator = text[at]
      const ends = separator === '\t' ? /[\t\r\n]/ : new RegExp(`[${separator}\\r\\n]`)
      while (text[at] === separator) {
        at++
        fields.push(readField(ends))
      }
    } else {
      while (/[:=–—-]/.test(text[at] ?? '')) at++
      fields.push(readField(/[\r\n]/))
    }
    const line = text.slice(start, at).trim()
    while (at < text.length && /[\r\n]/.test(text[at])) at++
    if (line) rows.push({ line, pair: pair.toUpperCase(), word: cleanWord(fields[0] ?? ''), note: fields[1] ?? null })
  }
  return rows[0]?.pair === 'PAIR' ? rows.slice(1) : rows
}

function findProblem({ pair, word, note }: Row, letters: string, own: string): Problem | null {
  if (/[А-Яа-я]/.test(pair)) return { reason: 'cyrillic' }
  if (!/^[A-Z]{2}$/.test(pair)) return { reason: 'not-a-pair' }
  const letter = [...pair].find((l) => !letters.includes(l))
  if (letter) {
    const position = SPEFFZ.indexOf(letter)
    return position < 0
      ? { reason: 'unknown-letter', letter }
      : { reason: 'replaced-letter', letter, instead: own[position] }
  }
  if (!word) return { reason: 'no-word' }
  if (word.length > MAX_WORD || (note?.length ?? 0) > MAX_NOTE) return { reason: 'too-long' }
  return null
}

/** What importing `text` would do. `own` is the user's letter scheme. */
export function previewImport(text: string, own: string, uses: 'speffz' | 'own', pairs: Pairs): Preview {
  const preview: Preview = { added: [], changed: [], unchanged: 0, problems: [] }
  const valid = new Map<string, Row>()
  for (const row of readRows(text)) {
    const problem = findProblem(row, uses === 'speffz' ? SPEFFZ : own, own)
    if (problem) {
      preview.problems.push({ line: row.line, ...problem })
      continue
    }
    const pair = uses === 'speffz' ? toDisplay(row.pair, own) : row.pair
    // The last row wins; the earlier one is listed.
    const earlier = valid.get(pair)
    if (earlier) preview.problems.push({ line: earlier.line, reason: 'repeated', pair })
    valid.set(pair, row)
  }
  for (const [pair, { word, note }] of valid) {
    const before = pairs.get(pair)
    // A list without notes keeps the ones that exist.
    const row = { pair, word, note: note ?? before?.note ?? '' }
    if (!before) preview.added.push(row)
    else if (before.word === word && before.note === row.note) preview.unchanged++
    else preview.changed.push({ ...row, before })
  }
  return preview
}

const quote = (field: string) => (/[",;\t\r\n]|^\s|\s$/.test(field) ? `"${field.replaceAll('"', '""')}"` : field)

/** With a byte order mark, so that Excel reads it as UTF-8. Includes pairs of letters no longer in use. */
export function toCsv(pairs: Pairs): string {
  const rows = [...pairs].sort(([a], [b]) => (a < b ? -1 : 1))
  return `\uFEFF${[['pair', 'word', 'note'], ...rows.map(([pair, { word, note }]) => [pair, word, note])]
    .map((fields) => fields.map(quote).join(','))
    .join('\r\n')}\r\n`
}
