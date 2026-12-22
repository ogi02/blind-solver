// Comm sheets (#12): reading a grid or a list of pairs and algs, checking every alg on the cube model,
// and writing a set as a grid.
import {
  AlgError,
  applyMoves,
  fromDisplay,
  isSolved,
  letterOfName,
  METHODS,
  parseMoves,
  pieceName,
  pieceStatus,
  solvedCube,
  SPEFFZ,
  stickerName,
  toDisplay,
  type AlgErrorCode,
  type PieceType,
} from '../cube'
import { checkAlg, defaultAlg, overrideId, type AlgSource, type CaseSet, type Overrides } from './cases.ts'

/** How single letters in a sheet are read. Sticker names such as UBL are always read as such. */
export type SheetLetters = 'speffz' | 'own'

export type SheetProblem =
  | { reason: 'unknown-letter' | 'not-speffz' | 'buffer'; token: string }
  /** The letter exists in Speffz, but the user has replaced it. */
  | { reason: 'replaced-letter'; token: string; instead: string }
  | { reason: 'syntax'; code: AlgErrorCode; found: string }
  | { reason: 'not-a-pair' | 'wrong' | 'other-buffer' | 'too-long' | 'repeated' }

/** `at`: the pair in the user's letters, or the text of the sheet that the problem is in. `alg`: the cell, if it has one. */
export type SheetIssue = { at: string; alg?: string } & SheetProblem

/** An alg that importing would save. `before` is the alg the user has now. Back to the app's alg if `isDefault`. */
export type SheetChange = { pair: string; text: string; before: string; isDefault: boolean }

export type SheetPreview = {
  layout: 'grid' | 'list'
  /** For pairs without an own alg. */
  added: SheetChange[]
  /** For pairs with an own alg, which this replaces. */
  changed: SheetChange[]
  unchanged: number
  issues: SheetIssue[]
  /** More algs fit with rows and columns swapped: the sheet is probably transposed. */
  looksTransposed: boolean
  /** Some targets or algs are for a different buffer. */
  isOtherBuffer: boolean
}

/** As long as an own alg can be. */
export const MAX_SHEET_ALG = 300
/** A cell without any move in it, such as "-" on the diagonal. */
const isBlank = (cell: string) => !/[A-Za-z]/.test(cell) || /^\s*x\s*$/i.test(cell)

/**
 * Splits CSV or pasted spreadsheet cells. Separators inside quotes or brackets do not split, so that
 * `AB, [R, U]` is two fields without any quotes. Tabs always split, and a line with a bracket that is
 * not closed is split again without brackets, so that one broken cell cannot take the next ones with it.
 */
export function splitRows(text: string, separator: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let depth = 0
  let isQuoted = false
  let rowStart = 0
  let ignoresBrackets = false
  // Ends with a line break, so that the last line is checked like the others.
  const input = `${text.replace(/^\uFEFF/, '')}\n`
  for (let i = 0; i < input.length; i++) {
    const char = input[i]
    if (isQuoted) {
      if (char === '"' && input[i + 1] === '"') {
        field += '"'
        i++
      } else if (char === '"') isQuoted = false
      else field += char
    } else if (char === '"' && !field.trim()) {
      isQuoted = true
      field = ''
    } else if (char === separator && (depth === 0 || ignoresBrackets || separator === '\t')) {
      row.push(field.trim())
      field = ''
    } else if ((char === '\r' || char === '\n') && depth > 0 && !ignoresBrackets) {
      // Again from the start of the line.
      i = rowStart - 1
      row = []
      field = ''
      depth = 0
      ignoresBrackets = true
    } else if (char === '\r' || char === '\n') {
      if (char === '\r' && input[i + 1] === '\n') i++
      row.push(field.trim())
      rows.push(row)
      row = []
      field = ''
      depth = 0
      rowStart = i + 1
      ignoresBrackets = false
    } else {
      if (char === '[' || char === '(') depth++
      if ((char === ']' || char === ')') && depth > 0) depth--
      field += char
    }
  }
  if (field.trim() || row.length > 0) rows.push([...row, field.trim()])
  return rows.filter((fields) => fields.some(Boolean))
}

/** Tabs from a spreadsheet, else what separates the first line of several cells outside brackets. A title may come first. */
function findSeparator(text: string): string {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim()).slice(0, 5)
  const first = lines.find((line) => /[\t,;]/.test(line)) ?? ''
  if (first.includes('\t')) return '\t'
  const outside = first.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]|\([^)]*\)/g, '')
  return outside.includes(';') ? ';' : ','
}

const nameLength = (type: PieceType) => (type === 'corner' ? 3 : 2)
const isName = (type: PieceType, token: string) => new RegExp(`^[UDFBRL]{${nameLength(type)}}$`, 'i').test(token)
/** One target: a letter, or a sticker name. */
const isTarget = (type: PieceType, token: string) => /^[A-Za-z]$/.test(token) || isName(type, token)

type TargetProblem = Extract<SheetProblem, { token: string }>
type Target = { letter: string } | { problem: TargetProblem }

function readTarget(set: CaseSet, token: string, uses: SheetLetters, own: string): Target {
  const upper = token.toUpperCase()
  const buffer = METHODS[set.type].find(({ id }) => id === set.method)!.buffer
  let letter: string | null
  if (upper.length === 1) {
    const scheme = uses === 'speffz' ? SPEFFZ : own
    if (!scheme.includes(upper)) {
      if (uses === 'speffz') return { problem: { reason: 'not-speffz', token } }
      const position = SPEFFZ.indexOf(upper)
      return { problem: position < 0 ? { reason: 'unknown-letter', token } : { reason: 'replaced-letter', token, instead: own[position] } }
    }
    letter = uses === 'speffz' ? upper : fromDisplay(upper, own)
  } else {
    letter = isName(set.type, upper) ? letterOfName(set.size, set.type, upper) : null
    if (!letter) return { problem: { reason: 'unknown-letter', token } }
  }
  if (pieceName(set.size, set.type, letter) === pieceName(set.size, set.type, buffer)) return { problem: { reason: 'buffer', token } }
  return { letter }
}

/** The two targets of a list row: "AB", "A B", "UBL-UFR", "UBLUFR". */
function splitPair(type: PieceType, field: string): [string, string] | null {
  const text = field.trim()
  if (/^[A-Za-z]{2}$/.test(text)) return [text[0], text[1]]
  const tokens = text.split(/[\s\-–—/>→]+/).filter(Boolean)
  if (tokens.length === 2 && tokens.every((token) => isTarget(type, token))) return [tokens[0], tokens[1]]
  const length = nameLength(type)
  if (tokens.length === 1 && text.length === 2 * length && isName(type, text.slice(0, length)) && isName(type, text.slice(length)))
    return [text.slice(0, length), text.slice(length)]
  return null
}

/** A cell of the sheet, before its targets are read. */
type RawCell = { first: string; second: string; alg: string; line: string }

function readCells(type: PieceType, text: string): { layout: 'grid' | 'list'; cells: RawCell[]; issues: SheetIssue[] } {
  const rows = splitRows(text, findSeparator(text))
  const issues: SheetIssue[] = []
  const isHeader = ([, ...columns]: string[]) => columns.filter(Boolean).length >= 2 && columns.every((token) => !token || isTarget(type, token))
  // Below a title such as "Edge comms UF", in rows of one cell.
  const start = rows.findIndex((fields) => fields.filter(Boolean).length > 1)
  const header = start >= 0 && isHeader(rows[start]) ? start : -1
  if (header >= 0) {
    const columns = rows[header].slice(1)
    const cells = rows.slice(header + 1).flatMap(([first = '', ...algs]) => {
      if (!first) {
        if (algs.some((alg) => !isBlank(alg))) issues.push({ at: algs.filter(Boolean).join(' ').slice(0, 60), reason: 'not-a-pair' })
        return []
      }
      return algs.flatMap((alg, column) => {
        if (isBlank(alg)) return []
        // A cell without a column: listed, not left out without a word.
        if (!columns[column]) {
          issues.push({ at: first, alg, reason: 'not-a-pair' })
          return []
        }
        return [{ first, second: columns[column], alg, line: `${first} ${columns[column]}` }]
      })
    })
    return { layout: 'grid', cells, issues }
  }
  const cells = rows.flatMap((fields, index): RawCell[] => {
    const line = fields.filter(Boolean).join(', ')
    let pair: [string, string] | null = null
    let alg = ''
    if (fields.length >= 3 && isTarget(type, fields[0]) && isTarget(type, fields[1])) {
      pair = [fields[0], fields[1]]
      alg = fields.slice(2).join(', ')
    } else if (fields.length >= 2) {
      pair = splitPair(type, fields[0])
      alg = fields.slice(1).join(', ')
    } else {
      // "AB: alg", "AB alg" or "UBL-UFR alg": the pair ends at a colon outside brackets, or at the first space.
      const colon = /^([^[(:]+):(.*)$/.exec(fields[0])
      const [, head, rest] = colon ?? /^(\S+)\s*(.*)$/.exec(fields[0]) ?? ['', fields[0], '']
      pair = splitPair(type, head)
      alg = rest.trim()
    }
    // A header such as "pair, alg".
    if (!pair && index === 0) return []
    if (!pair) {
      issues.push({ at: line.slice(0, 60), reason: 'not-a-pair' })
      return []
    }
    return isBlank(alg) ? [] : [{ first: pair[0], second: pair[1], alg, line }]
  })
  return { layout: 'list', cells, issues }
}

/** Whether the alg is a 3-cycle of pieces without the buffer piece: an alg for another buffer. */
function isForOtherBuffer(set: CaseSet, text: string): boolean {
  const buffer = METHODS[set.type].find(({ id }) => id === set.method)!.buffer
  try {
    const state = applyMoves(solvedCube(set.size), parseMoves(text, set.size))
    const other: PieceType = set.type === 'edge' ? 'corner' : 'edge'
    if (!isSolved(state, other)) return false
    const moved = new Set([...SPEFFZ].filter((letter) => pieceStatus(state, set.type, letter) !== 'solved').map((letter) => pieceName(set.size, set.type, letter)))
    return moved.size === 3 && !moved.has(pieceName(set.size, set.type, buffer))
  } catch {
    return false
  }
}

type PreviewOptions = { uses: SheetLetters; own: string; transposed: boolean; overrides: Overrides }

/** What importing `text` into the set would do. The set's cases must be loaded. */
export function previewSheet(set: CaseSet, text: string, { uses, own, transposed, overrides }: PreviewOptions): SheetPreview {
  const { layout, cells, issues } = readCells(set.type, text)
  const preview: SheetPreview = { layout, added: [], changed: [], unchanged: 0, issues, looksTransposed: false, isOtherBuffer: false }
  // A target with a problem is listed once, not for every cell of its row or column.
  const listed = new Set<string>()
  const valid = new Map<string, { text: string; line: string }>()
  let fitsOtherWay = 0
  for (const cell of cells) {
    const first = readTarget(set, cell.first, uses, own)
    const second = readTarget(set, cell.second, uses, own)
    const bad = [first, second].find((target) => 'problem' in target)
    if (bad && 'problem' in bad) {
      const at = layout === 'grid' ? bad.problem.token : cell.line
      if (!listed.has(at)) preview.issues.push({ at, ...bad.problem })
      listed.add(at)
      continue
    }
    const letters = 'letter' in first && 'letter' in second ? first.letter + second.letter : ''
    // The diagonal of a grid.
    if (letters[0] === letters[1]) continue
    const pair = transposed ? letters[1] + letters[0] : letters
    const at = toDisplay(pair, own)
    if (!Object.hasOwn(set.cases, pair)) {
      preview.issues.push({ at, alg: cell.alg, reason: 'not-a-pair' })
      continue
    }
    if (cell.alg.length > MAX_SHEET_ALG) {
      preview.issues.push({ at, alg: cell.alg.slice(0, 60), reason: 'too-long' })
      continue
    }
    const checked = checkAlg(set, pair, cell.alg)
    if ('alg' in checked) {
      const earlier = valid.get(pair)
      if (earlier) preview.issues.push({ at, alg: earlier.text, reason: 'repeated' })
      valid.set(pair, { text: checked.alg.text, line: cell.line })
      continue
    }
    if (checked.error instanceof AlgError) {
      const { code, position } = checked.error
      // The whole word around the place, so that "Rx2" and not only "x" is shown.
      const found = /^[^\s[\](),:;]+/.exec(cell.alg.slice(position))?.[0] ?? cell.alg.charAt(position)
      preview.issues.push({ at, alg: cell.alg, reason: 'syntax', code, found })
      continue
    }
    if ('alg' in checkAlg(set, pair[1] + pair[0], cell.alg)) fitsOtherWay++
    preview.issues.push({ at, alg: cell.alg, reason: isForOtherBuffer(set, cell.alg) ? 'other-buffer' : 'wrong' })
  }
  preview.looksTransposed = fitsOtherWay > valid.size
  preview.isOtherBuffer = preview.issues.some(({ reason }) => reason === 'buffer' || reason === 'other-buffer')
  for (const [pair, { text }] of valid) {
    const own = overrides.get(overrideId(set, pair))
    const before = own?.text ?? defaultAlg(set, pair).text
    if (text === before) preview.unchanged++
    else (own ? preview.changed : preview.added).push({ pair, text, before, isDefault: text === defaultAlg(set, pair).text })
  }
  return preview
}

const quote = (field: string) => (/[",;\t\r\n]|^\s|\s$/.test(field) ? `"${field.replaceAll('"', '""')}"` : field)

/**
 * The set as a grid: rows are the first target, columns the second, both in the user's letters, with the buffer in the corner.
 * The user's own algs where there are any. With a byte order mark, so that Excel reads it as UTF-8.
 */
export function toSheetCsv(set: CaseSet, overrides: Overrides, own: string): string {
  const buffer = METHODS[set.type].find(({ id }) => id === set.method)!.buffer
  const byDisplay = (a: string, b: string) => (toDisplay(a, own) < toDisplay(b, own) ? -1 : 1)
  const targets = [...new Set(Object.keys(set.cases).map((pair) => pair[0]))].sort(byDisplay)
  const rows = [
    [stickerName(set.size, set.type, buffer), ...targets.map((letter) => toDisplay(letter, own))],
    ...targets.map((first) => [
      toDisplay(first, own),
      ...targets.map((second) => {
        const pair = first + second
        if (!Object.hasOwn(set.cases, pair)) return ''
        return (overrides.get(overrideId(set, pair)) ?? defaultAlg(set, pair)).text
      }),
    ]),
  ]
  return `\uFEFF${rows.map((fields) => fields.map(quote).join(',')).join('\r\n')}\r\n`
}

export const sheetFileName = (set: CaseSet) => `3-style-${set.type}s.csv`

/** Where imported algs come from, as stored with them. A long file name is cut. */
export const sheetSource = (fileName: string | null): AlgSource => (fileName ? { from: 'file', name: fileName.slice(0, 100) } : { from: 'paste' })
