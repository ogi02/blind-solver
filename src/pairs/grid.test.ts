import { describe, expect, test } from 'vitest'
import { SPEFFZ } from '../cube'
import { previewImport } from './csv'
import { readGrid } from './grid'
import type { Pairs } from './pairs'

const OWN = SPEFFZ.replace('X', 'Z')
const none: Pairs = new Map()
const read = (text: string, uses: 'own' | 'speffz' = 'own', isSwapped = false, pairs = none) => previewImport(text, OWN, uses, pairs, isSwapped)
const words = (...args: Parameters<typeof read>) => Object.fromEntries(read(...args).added.map(({ pair, word }) => [pair, word]))
const grid = (rows: string[][], separator = '\t', end = '\n') => rows.map((cells) => cells.join(separator)).join(end)
const SMALL = [['', 'A', 'B', 'C'], ['A', 'aardvark', 'abbey', ''], ['B', 'bait', '-', 'black coffee']]
const FOUND = { AA: 'aardvark', AB: 'abbey', BA: 'bait', BC: 'black coffee' }

describe('a grid', () => {
  test.each(['\t', ',', ';'])('is read with %j between the cells, and any line end', (separator) => {
    for (const end of ['\n', '\r\n', '\r']) expect(words(grid(SMALL, separator, end))).toEqual(FOUND)
    expect(words(`\uFEFF${grid(SMALL, separator)}\n\n`)).toEqual(FOUND)
  })

  test('can have titles above it, anything in the corner, small letters and empty columns on the left', () => {
    expect(words(`My pairs\n\n2026, second try\n${grid(SMALL)}`)).toEqual(FOUND)
    expect(words(`My pairs\t\t\t\n${grid(SMALL)}`)).toEqual(FOUND)
    expect(words(`sep=;\n${grid(SMALL, ';')}`)).toEqual(FOUND)
    for (const corner of ['UF', '1st \\ 2nd', 'A', '🙂', 'pair']) expect(words(grid([[corner, 'A', 'B', 'C'], ...SMALL.slice(1)]))).toEqual(FOUND)
    expect(words(grid(SMALL.map((cells) => cells.map((cell) => (cell.length === 1 ? cell.toLowerCase() : cell)))))).toEqual(FOUND)
    expect(words(grid([['Title'], ...SMALL.map((cells) => ['', '', ...cells])]))).toEqual(FOUND)
  })

  test('is recognised only by a row of at least two single letters', () => {
    expect(readGrid(grid([['', 'A'], ['A', 'aardvark']]))).toBeNull()
    expect(readGrid(grid([['', 'A', 'B', 'Notes'], ['A', 'aardvark', 'abbey', 'nice']]))).toBeNull()
    expect(readGrid(grid([['', 'A', '', 'B'], ['A', 'aardvark', '', 'abbey']]))).toHaveLength(2)
  })

  test('can come in two parts, each with its letters across the top', () => {
    expect(words(grid([...SMALL, [''], ['', 'D', 'E'], ['A', 'adder', 'aero'], ['B', 'bed', 'bee']]))).toEqual({
      ...FOUND, AD: 'adder', AE: 'aero', BD: 'bed', BE: 'bee',
    })
  })

  test('has the whole cell as the word', () => {
    const cells = ['a, b; c', 'black, or white', ':( sad', 'happy :)', '"never closed', '"quoted" word', '5" disk', 'котка', '007', '🐍', '€', '#️⃣', 'x']
    const header = ['', ...OWN.slice(0, cells.length)]
    expect(Object.values(words(grid([header, ['Z', ...cells]])))).toEqual(cells)
    expect(words('\t"A"\tB\nA\t"two\nlines"\t"say ""hi"""')).toEqual({ AA: 'two lines', AB: 'say "hi"' })
    expect(words(',A,B\nA,"x, y",(open\nB,"say ""hi""",z)')).toEqual({ AA: 'x, y', AB: '(open', BA: 'say "hi"', BB: 'z)' })
    expect(words('",A,B"\n"A,aardvark,""x, y"""')).toEqual({ AA: 'aardvark', AB: 'x, y' })
  })

  test('has empty cells and cells with only punctuation, which change nothing', () => {
    const pairs: Pairs = new Map([['AB', { word: 'abbey', note: 'mine', changedAt: 1 }], ['AC', { word: 'acid', note: 'mine', changedAt: 1 }]])
    const cells = ['', '-', '–', '…', '?', '/', '...', '=', '*', '\u00A0']
    const preview = read(grid([['', ...OWN.slice(0, cells.length)], ['A', ...cells]]), 'own', false, pairs)
    expect(preview).toMatchObject({ added: [], changed: [], unchanged: 0, leftOut: 0, grid: { problems: [], example: null } })
    // Notes stay.
    expect(read(grid([['', 'B', 'C'], ['A', 'abbot', 'acid']]), 'own', false, pairs)).toMatchObject({
      changed: [{ pair: 'AB', word: 'abbot', note: 'mine' }], unchanged: 1,
    })
  })

  test('shows an example that is not on the diagonal, and can be read the other way round', () => {
    expect(read(grid(SMALL)).grid!.example).toEqual({ row: 'A', column: 'B', word: 'abbey', pair: 'AB' })
    expect(read(grid(SMALL), 'own', true).grid!.example).toEqual({ row: 'A', column: 'B', word: 'abbey', pair: 'BA' })
    expect(words(grid(SMALL), 'own', true)).toEqual({ AA: 'aardvark', BA: 'abbey', AB: 'bait', CB: 'black coffee' })
  })

  test('can use Speffz letters', () => {
    const sheet = grid([['', 'A', 'X'], ['X', 'zebra', 'zz'], ['A', '', 'azure']])
    expect(words(sheet, 'speffz')).toEqual({ ZA: 'zebra', ZZ: 'zz', AZ: 'azure' })
    expect(read(sheet, 'speffz').grid!.example).toEqual({ row: 'X', column: 'A', word: 'zebra', pair: 'ZA' })
  })

  test('lists a wrong letter once with its words, and counts every word once', () => {
    const { added, leftOut, problems, grid: found } = read(grid([['', 'A', 'X', 'Б'], ['A', 'a', 'ax', 'аб'], ['X', 'xa', 'xx', ''], ['B', 'ba', 'bx', 'бб'], ['Total', '3', '', '']]))
    expect(added.map(({ pair }) => pair)).toEqual(['AA', 'BA'])
    expect(problems).toEqual([])
    expect(leftOut).toBe(7)
    expect(found!.problems).toEqual([
      { line: 'column', at: 'X', count: 3, reason: 'replaced-letter', letter: 'X', instead: 'Z' },
      { line: 'column', at: 'Б', count: 2, reason: 'cyrillic' },
      { line: 'row', at: 'X', count: 2, reason: 'replaced-letter', letter: 'X', instead: 'Z' },
      { line: 'row', at: 'TOTAL', count: 1, reason: 'unknown-letter', letter: 'TOTAL' },
    ])
    expect(read(grid([['', 'A', 'Z'], ['B', 'ba', 'bz']]), 'speffz').grid!.problems).toEqual([{ line: 'column', at: 'Z', count: 1, reason: 'not-speffz', letter: 'Z' }])
  })

  test('names the pair and word of every other problem', () => {
    const long = 'a'.repeat(61)
    const { added, leftOut, grid: found } = read(grid([['', 'A', 'B', '', 'B'], ['A', long, 'first', 'lost', 'second'], ['', 'gone', 'away'], ['C', 'c\uFFFDt']]))
    expect(added).toMatchObject([{ pair: 'AB', word: 'second' }])
    expect(leftOut).toBe(6)
    expect(found!.problems).toEqual([
      { line: 'column', words: ['lost'], count: 1, reason: 'no-column-letter' },
      { line: 'row', words: ['gone', 'away'], count: 2, reason: 'no-row-letter' },
      { pair: 'AA', word: long, reason: 'too-long' },
      { pair: 'AB', word: 'first', reason: 'repeated' },
      { pair: 'CA', word: 'c\uFFFDt', reason: 'unreadable' },
    ])
  })

  test('can have thousands of empty columns on the left', () => {
    const empty = Array<string>(5000).fill('')
    const rows = [...SMALL, ...Array<string[]>(50).fill([''])]
    expect(words(grid(rows.map((cells) => [...empty, ...cells])))).toEqual(FOUND)
  })

  test('with all pairs is read fast', () => {
    const sheet = grid([['', ...OWN], ...[...OWN].map((row) => [row, ...[...OWN].map((column) => (row === column ? '-' : `word ${row}${column}`))])])
    const started = performance.now()
    expect(read(sheet).added).toHaveLength(552)
    expect(performance.now() - started).toBeLessThan(500)
  })
})

describe('a list stays a list', () => {
  test.each([
    ['one letter as word and note', 'AB, x, y\nAC, acid\nAD, adder'],
    ['one letter as word and note further down', 'AB abbey\nAC, x, y\nAD, adder'],
    ['the same with tabs', 'pair\tword\tnote\r\nAB\ta\tb\r\nAC\tacid\t'],
    ['a single line', 'AB;a;b'],
    ['a pair with a mistake first', 'ABC, x, y\nAC, acid\nAD, adder'],
    ['letters after a dash', 'AB - a, b, c\nAC - acid'],
    ['letters with semicolons', 'AB;a;b;c\nAC;d;e\nAD;f;g'],
    ['Cyrillic letters', 'АБ, а, б\nАВ, в, г'],
    ['letters as headings', 'A,B,C\nA\nAB abbey\nB\nBA bait'],
    ['one letter as word and note last, before a stray letter', 'AB;abbey\nFV;a;b\nA'],
    ['a line of letters between pairs that are all wrong', 'ABC;abbey\nA;B;C\nABD;black knight'],
    ['a line of letters at the end', '"AB", котка\nA;B;C'],
    ['quotes and empty lines', '"AB","a","b"\n\n\n"AC","acid",""\n'],
  ])('%s', (_, text) => {
    expect(readGrid(text)).toBeNull()
  })

  test('a title that looks like a pair does not hide a grid, but a list does', () => {
    expect(words(`My pairs\n${grid(SMALL)}`)).toEqual(FOUND)
    expect(words(`UF\n${grid(SMALL)}`)).toEqual(FOUND)
  })
})
