// Reading pasted lists and CSV files of letter pairs, and writing them.
import { SPEFFZ, toDisplay } from '../cube'
import { readGrid, type GridCell } from './grid.ts'
import { cleanWord, isDouble, MAX_NOTE, MAX_WORD, type Pair, type Pairs } from './pairs.ts'

type LetterProblem =
  | { reason: 'cyrillic' }
  | { reason: 'unknown-letter' | 'not-speffz'; letter: string }
  /** The letter exists in Speffz, but the user has replaced it. */
  | { reason: 'replaced-letter'; letter: string; instead: string }
type Problem =
  | LetterProblem
  | { reason: 'not-a-pair' | 'no-word' | 'too-long' | 'unreadable' }
  | { reason: 'repeated'; pair: string }
type WordProblem = { pair: string; word: string; reason: 'too-long' | 'unreadable' | 'repeated' }
/** A row or column of a grid that is left out, with the number of its words. */
type LineProblem = { line: 'row' | 'column'; count: number } & (
  | ({ at: string } & LetterProblem)
  | { words: string[]; reason: 'no-row-letter' | 'no-column-letter' }
)
export type GridProblem = LineProblem | WordProblem

export type LettersUsed = 'speffz' | 'own'

type ImportRow = { pair: string; word: string; note: string }
export type Preview = {
  added: ImportRow[]
  changed: (ImportRow & { before: Pair })[]
  unchanged: number
  /** Rows of a list that are left out. */
  problems: ({ line: string } & Problem)[]
  /** How many words are left out. */
  leftOut: number
  /** If the text is a grid. `example`: a word of it, with the letters of its row and column as they are there. */
  grid?: { problems: GridProblem[]; example: { row: string; column: string; word: string; pair: string } | null }
}

type Row = { line: string; pair: string; word: string; note: string }

/** A quote that is not closed within this many characters is an ordinary character. */
const MAX_QUOTED = 5000

/** The settings of a file and not a pair: Anki's "#separator:tab", Excel's "sep=;", and empty table rows. */
const isSkipped = (line: string) => /^#[\w ]+:|^sep=.?$|^[\s,;]*$/i.test(line.trim())

/** Splits "AB word", "AB, word, note" and quoted CSV, where a field may contain line breaks. */
function readRows(text: string): Row[] {
  const rows: Row[] = []
  let at = text.startsWith('\uFEFF') ? 1 : 0

  /** The text between quotes, or `null` when these are not quotes around a whole field. */
  const readQuoted = (ends: RegExp, maxLength: number) => {
    let field = ''
    for (let i = at + 1; i < text.length && i <= at + maxLength; i++) {
      if (text[i] === '"') {
        if (text[i + 1] !== '"') {
          let end = i + 1
          while (text[end] === ' ') end++
          if (end < text.length && !ends.test(text[end]) && !(end > i + 1 && ends.test(' '))) return null
          at = end
          return field
        }
        i++
      }
      field += text[i]
    }
    return null
  }
  /** Reads up to one of the `ends`, which is left for the caller. */
  const readField = (ends: RegExp, maxQuoted = MAX_QUOTED) => {
    while (text[at] === ' ') at++
    const quoted = text[at] === '"' ? readQuoted(ends, maxQuoted) : null
    if (quoted !== null) return quoted.trim()
    const start = at
    while (at < text.length && !ends.test(text[at])) at++
    return text.slice(start, at).trim()
  }
  const lineEnd = () => {
    const newline = /[\r\n]/g
    newline.lastIndex = at
    return newline.exec(text)?.index ?? text.length
  }

  while (at < text.length) {
    const start = at
    const end = lineEnd()
    if (isSkipped(text.slice(at, end))) {
      at = end + 1
      continue
    }
    const pair = readField(/[\s,;:=–—-]/)
    if (/[,;\t]/.test(pair) && /^[\s,;]*$/.test(text.slice(at, end))) {
      // Excel puts a whole row in one cell when it expects another separator.
      rows.push(...readRows(pair))
      at = end + 1
      continue
    }
    // "AB , word" is separated by the comma, not by the space.
    while (text[at] === ' ') at++
    const fields: string[] = []
    if (/[,;\t]/.test(text[at] ?? '')) {
      const separator = text[at]
      const ends = separator === '\t' ? /[\t\r\n]/ : new RegExp(`[${separator}\\r\\n]`)
      while (text[at] === separator) {
        at++
        fields.push(readField(ends, fields.length ? MAX_QUOTED : 2 * MAX_WORD))
      }
    } else {
      while (/[:=–—-]/.test(text[at] ?? '')) at++
      fields.push(readField(/[\r\n]/))
    }
    const line = text.slice(start, at).trim()
    while (at < text.length && /[\r\n]/.test(text[at])) at++
    const [word, ...notes] = fields
    // A note without quotes can contain the separator itself.
    rows.push({ line, pair: pair.toUpperCase(), word: cleanWord(word), note: notes.filter(Boolean).join(', ') })
  }
  return rows[0]?.pair === 'PAIR' ? rows.slice(1) : rows
}

/** Files are UTF-8, or what Excel writes on Windows: UTF-16, or the code page of the system. */
export function decodeText(bytes: ArrayBuffer): string {
  const [first, second] = new Uint8Array(bytes)
  if (first === 0xff && second === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (first === 0xfe && second === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    const cyrillic = new TextDecoder('windows-1251').decode(bytes)
    // Mostly words like "cafй": a Western file, not a Bulgarian one.
    const words = cyrillic.match(/[a-zа-я]*[а-я][a-zа-я]*/gi) ?? []
    const mixed = words.filter((word) => /[a-z]/i.test(word)).length
    return mixed > words.length / 2 ? new TextDecoder('windows-1252').decode(bytes) : cyrillic
  }
}

/** `letter` can also be something else that a grid has in its place. */
function findLetterProblem(letter: string, uses: LettersUsed, own: string): LetterProblem | null {
  if (/^[А-Я]$/.test(letter)) return { reason: 'cyrillic' }
  if (letter.length === 1 && (uses === 'speffz' ? SPEFFZ : own).includes(letter)) return null
  if (uses === 'speffz') return { reason: 'not-speffz', letter }
  const position = letter.length === 1 ? SPEFFZ.indexOf(letter) : -1
  return position < 0 ? { reason: 'unknown-letter', letter } : { reason: 'replaced-letter', letter, instead: own[position] }
}

function findProblem({ line, pair, word, note }: Row, uses: LettersUsed, own: string): Problem | null {
  if (line.includes('\uFFFD')) return { reason: 'unreadable' }
  if (/[А-Яа-я]/.test(pair)) return { reason: 'cyrillic' }
  if (!/^[A-Z]{2}$/.test(pair)) return { reason: 'not-a-pair' }
  const problem = [...pair].map((letter) => findLetterProblem(letter, uses, own)).find((found) => found !== null)
  if (problem) return problem
  if (!word) return { reason: 'no-word' }
  if (word.length > MAX_WORD || note.length > MAX_NOTE) return { reason: 'too-long' }
  return null
}

type Read = Pick<Preview, 'problems' | 'leftOut' | 'grid'> & { valid: Map<string, { word: string; note: string }> }

function readList(text: string, own: string, uses: LettersUsed): Read {
  const problems: Preview['problems'] = []
  const valid = new Map<string, Row>()
  for (const row of readRows(text)) {
    const problem = findProblem(row, uses, own)
    if (problem) {
      problems.push({ line: row.line, ...problem })
      continue
    }
    const pair = uses === 'speffz' ? toDisplay(row.pair, own) : row.pair
    // The last row wins; the earlier one is listed.
    const earlier = valid.get(pair)
    if (earlier) problems.push({ line: earlier.line, reason: 'repeated', pair })
    valid.set(pair, row)
  }
  return { valid, problems, leftOut: problems.length }
}

function checkGrid(cells: readonly GridCell[], own: string, uses: LettersUsed, isSwapped: boolean): Read {
  // Each row and column is listed once.
  const lines = new Map<string, LineProblem>()
  const words: WordProblem[] = []
  const valid = new Map<string, { word: string; note: string; cell: GridCell }>()
  let leftOut = 0
  /** Whether the letter is right. If not, counts the word. */
  const checkLine = (line: 'row' | 'column', letter: string, index: number, word: string) => {
    const problem = letter ? findLetterProblem(letter, uses, own) : null
    if (letter && !problem) return true
    const key = letter ? `${line} ${letter}` : `${line} at ${index}`
    let listed = lines.get(key)
    if (!listed) {
      listed = problem ? { line, at: letter, count: 0, ...problem } : { line, words: [], count: 0, reason: `no-${line}-letter` }
      lines.set(key, listed)
    }
    listed.count++
    if ('words' in listed) listed.words.push(word)
    return false
  }
  for (const cell of cells) {
    const { row, column, word } = cell
    const isRowRight = checkLine('row', row, cell.rowIndex, word)
    if (!checkLine('column', column, cell.columnIndex, word) || !isRowRight) {
      leftOut++
      continue
    }
    const letters = isSwapped ? column + row : row + column
    const pair = uses === 'speffz' ? toDisplay(letters, own) : letters
    if (word.includes('\uFFFD') || word.length > MAX_WORD) {
      words.push({ pair, word, reason: word.length > MAX_WORD ? 'too-long' : 'unreadable' })
      continue
    }
    const earlier = valid.get(pair)
    if (earlier) words.push({ pair, word: earlier.word, reason: 'repeated' })
    valid.set(pair, { word, note: '', cell })
  }
  const shown = [...valid].find(([pair]) => !isDouble(pair))
  const example = shown ? { row: shown[1].cell.row, column: shown[1].cell.column, word: shown[1].word, pair: shown[0] } : null
  return { valid, problems: [], leftOut: leftOut + words.length, grid: { problems: [...lines.values(), ...words], example } }
}

/**
 * What importing `text` would do. `own` is the user's letter scheme. `isSwapped` is for a grid with the first
 * letters across the top.
 */
export function previewImport(text: string, own: string, uses: LettersUsed, pairs: Pairs, isSwapped = false): Preview {
  const cells = readGrid(text)
  const { valid, ...read } = cells ? checkGrid(cells, own, uses, isSwapped) : readList(text, own, uses)
  const preview: Preview = { added: [], changed: [], unchanged: 0, ...read }
  for (const [pair, { word, note }] of valid) {
    const before = pairs.get(pair)
    // A row without a note keeps the one that exists.
    const row = { pair, word, note: note || before?.note || '' }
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
