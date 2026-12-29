// @vitest-environment node
import { beforeAll, expect, test } from 'vitest'
import { formatAlg, parseMoves, SPEFFZ } from '../cube'
import { Database } from '../data/db'
import { findCaseSet, loadAllCaseSets, readOverrides, saveImported, type Overrides } from './cases'
import { splitRows } from '../data/table'
import { previewSheet, toSheetCsv, type SheetPreview } from './commSheet'

const edges = findCaseSet('edge', '3style')!
const corners = findCaseSet('corner', '3style')!
beforeAll(loadAllCaseSets)

const OWN = 'ABCDEFGHIJKLMNOPQRSTUVWZ'
const none: Overrides = new Map()
const options = { uses: 'own' as const, own: OWN, transposed: false, overrides: none }
/** The same alg without brackets: valid, but not the app's text. */
const flat = (text: string) => formatAlg(parseMoves(text, 3), 3)
const grid = (rows: string[][]) => rows.map((row) => row.join('\t')).join('\n')
const reasons = ({ issues }: SheetPreview) => issues.map(({ at, reason }) => `${at} ${reason}`)

test('splits cells, without splitting quotes or brackets', () => {
  expect(splitRows('\uFEFFAB, [R, U]\n"BA","x\n""y"""\r\n\n', ',')).toEqual([
    ['AB', '[R, U]'],
    ['BA', 'x\n"y"'],
  ])
})

test('a bracket that is not closed does not take the next cells with it', () => {
  expect(splitRows("A\t[R U R'\tB\nC, [R U R', D\nE, [R, U]", ',')).toEqual([
    ['A\t[R U R\'\tB'],
    ['C', "[R U R'", 'D'],
    ['E', '[R, U]'],
  ])
  expect(splitRows("A\t[R U R'\tB, [R, U]", '\t')).toEqual([['A', "[R U R'", 'B, [R, U]']])
  const text = grid([
    ['UF', 'A', 'B', 'D'],
    ['A', '-', "[R U R'", edges.cases.AD],
    ['B', edges.cases.BA, '', '', "R U R'"],
  ])
  const preview = previewSheet(edges, text, options)
  expect(preview.unchanged).toBe(2)
  expect(reasons(preview)).toEqual(['B not-a-pair', 'AB syntax'])
})

test('a title above the grid is skipped', () => {
  const text = grid([['Edge comms UF'], [''], ['', 'A', 'B'], ['A', '', edges.cases.AB], ['B', edges.cases.BA, '']])
  const preview = previewSheet(edges, text, options)
  expect(preview).toMatchObject({ layout: 'grid', unchanged: 2, issues: [], isOtherBuffer: false })
  const csv = `Edge comms UF\n,A,B\nA,,"${edges.cases.AB}"\nB,"${edges.cases.BA}",`
  expect(previewSheet(edges, csv, options)).toMatchObject({ layout: 'grid', unchanged: 2, issues: [] })
})

test('a grid: rows are the first target, columns the second', () => {
  const text = grid([
    ['UF', 'A', 'B', 'D'],
    ['A', '-', flat(edges.cases.AB), edges.cases.AD],
    ['B', edges.cases.BA, '', "R U R'"],
    ['D', "R U R' ]", '', ''],
  ])
  const preview = previewSheet(edges, text, options)
  expect(preview.layout).toBe('grid')
  expect(preview.added.map(({ pair }) => pair)).toEqual(['AB'])
  expect(preview.unchanged).toBe(2)
  expect(preview.issues).toEqual([
    { at: 'BD', alg: "R U R'", reason: 'wrong' },
    { at: 'DA', alg: "R U R' ]", reason: 'syntax', code: 'unmatched-bracket', found: ']' },
  ])
  expect(preview.looksTransposed).toBe(false)
})

test('an own alg is replaced only if it is listed as changed', () => {
  const overrides: Overrides = new Map([['edge/3style/AB', { text: 'mine', isSetup: false }]])
  const text = `AB, ${flat(edges.cases.AB)}\nAD ${edges.cases.AD}`
  const preview = previewSheet(edges, text, { ...options, overrides })
  expect(preview.layout).toBe('list')
  expect(preview.changed).toEqual([{ pair: 'AB', text: flat(edges.cases.AB), before: 'mine', isDefault: false }])
  // Back to the app's alg.
  const back = previewSheet(edges, `AB: ${edges.cases.AB}`, { ...options, overrides })
  expect(back.changed).toEqual([{ pair: 'AB', text: edges.cases.AB, before: 'mine', isDefault: true }])
})

test('a list in Speffz, own letters or sticker names', () => {
  const text = [
    'pair,alg',
    `UB UR, ${flat(edges.cases.AB)}`,
    `UBUL\t${flat(edges.cases.AD)}`,
    `A,E,${flat(edges.cases.AE)}`,
    `BZ, ${flat(edges.cases.BX)}`,
    `BX, ${flat(edges.cases.BX)}`,
    `?? ${edges.cases.AB}`,
  ].join('\n')
  const preview = previewSheet(edges, text, options)
  expect(preview.added.map(({ pair }) => pair)).toEqual(['AB', 'AD', 'AE', 'BX'])
  expect(reasons(preview)).toEqual([`?? ${edges.cases.AB} not-a-pair`, `BX, ${flat(edges.cases.BX)} replaced-letter`])
  expect(preview.issues[1]).toMatchObject({ instead: 'Z' })
  const speffz = previewSheet(edges, `BX, ${flat(edges.cases.BX)}\nBZ, R`, { ...options, uses: 'speffz' })
  expect(speffz.added.map(({ pair }) => pair)).toEqual(['BX'])
  expect(reasons(speffz)).toEqual(['BZ, R not-speffz'])
  // UBL and BUL are two stickers of one corner.
  const sticker = previewSheet(corners, `UBL BUL, ${flat(corners.cases.AR)}\nUBLUBR ${flat(corners.cases.AB)}`, options)
  expect(sticker.added.map(({ pair }) => pair)).toEqual(['AR', 'AB'])
})

test('a transposed sheet is noticed, and can be read the other way', () => {
  const targets = ['A', 'B', 'D', 'E']
  const text = grid([['', ...targets], ...targets.map((row) => [row, ...targets.map((column) => (row === column ? '' : edges.cases[column + row]))])])
  const preview = previewSheet(edges, text, options)
  expect(preview.looksTransposed).toBe(true)
  // Only the flip of UL, which is the same both ways.
  expect(preview.unchanged).toBe(2)
  const transposed = previewSheet(edges, text, { ...options, transposed: true })
  expect(transposed).toMatchObject({ looksTransposed: false, unchanged: 12, issues: [] })
})

test('a sheet for another buffer is refused, with a hint', () => {
  // UF is the buffer: a sheet for UR has a column for it, and algs that cycle UR with two other pieces.
  const forUR = grid([
    ['UR', 'C', 'V', 'W'],
    ['V', edges.cases.VW, '', `[U: ${edges.cases.VW}]`],
  ])
  const preview = previewSheet(edges, forUR, options)
  expect(reasons(preview)).toEqual(['C buffer', 'VW other-buffer'])
  expect(preview.isOtherBuffer).toBe(true)
  expect(preview.added).toEqual([])
  expect(previewSheet(edges, `AB, ${edges.cases.AB}`, options).isOtherBuffer).toBe(false)
})

test('counts every alg that is left out, also those of a target that is listed once', () => {
  const { AB, AD, BA } = edges.cases
  const text = grid([
    ['UF', 'A', 'B', 'X', 'C', ''],
    ['A', '-', AB, AB, AD, AD],
    ['B', BA, '-', 'R', 'U', ''],
    ['', AB, AD, '', '', ''],
  ])
  const preview = previewSheet(edges, text, options)
  expect(reasons(preview)).toEqual(['A not-a-pair', `${AB} ${AD} not-a-pair`, 'X replaced-letter', 'C buffer'])
  expect(preview.issues.map(({ count }) => count)).toEqual([undefined, 2, 2, 2])
  expect(preview).toMatchObject({ unchanged: 2, leftOut: 7 })
  expect(previewSheet(edges, `AB, ${AB}\nAD, R\n?? ${AB}\nAC, ${AB}\nBC, R`, options)).toMatchObject({ unchanged: 1, leftOut: 4 })
})

test('the last of two rows for a pair wins', () => {
  const preview = previewSheet(edges, `AB, ${edges.cases.AB}\nAB, ${flat(edges.cases.AB)}`, options)
  expect(preview.added.map(({ text }) => text)).toEqual([flat(edges.cases.AB)])
  expect(reasons(preview)).toEqual(['AB repeated'])
})

test.each([edges, corners])('$id: the exported grid imports again as it is', (set) => {
  const pair = Object.keys(set.cases)[5]
  const overrides: Overrides = new Map([[`${set.id}/${pair}`, { text: flat(set.cases[pair]), isSetup: false }]])
  const csv = toSheetCsv(set, overrides, OWN)
  const [header, first] = csv.split('\r\n')
  expect(header).toBe(`\uFEFF${set.type === 'edge' ? 'UF' : 'UFR'},${[...OWN].filter((letter) => !(set.type === 'edge' ? 'CI' : 'CJM').includes(letter)).join(',')}`)
  expect(first).toMatch(/^A,,"\[/)
  const preview = previewSheet(set, csv, { ...options, overrides })
  expect(preview).toMatchObject({ layout: 'grid', added: [], changed: [], issues: [], unchanged: Object.keys(set.cases).length })
  expect(SPEFFZ).toHaveLength(24)
})

test('imported algs are stored with their source', async () => {
  const database = new Database(`sheet-${Math.random()}`)
  await saveImported(database, edges, [{ pair: 'AB', text: flat(edges.cases.AB), isDefault: false }], { from: 'file', name: 'comms.csv' })
  expect((await readOverrides(database, edges)).get('edge/3style/AB')).toEqual({ text: flat(edges.cases.AB), isSetup: false, source: { from: 'file', name: 'comms.csv' } })
  await saveImported(database, edges, [{ pair: 'AB', text: edges.cases.AB, isDefault: true }], { from: 'paste' })
  expect((await readOverrides(database, edges)).size).toBe(0)
})
