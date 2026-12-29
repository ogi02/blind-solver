import { afterEach, describe, expect, test } from 'vitest'
import { SPEFFZ } from '../cube'
import { Database } from '../data/db'
import { decodeText, previewImport, toCsv } from './csv'
import { alsoUsedBy, clearPair, countFilled, nextEmpty, pairSections, readPairs, savePairs, searchPairs, type Pairs } from './pairs'

const OWN = SPEFFZ.replace('X', 'Z')
const make = (words: Record<string, string>): Pairs =>
  new Map(Object.entries(words).map(([pair, word]) => [pair, { word, note: '', changedAt: 1 }]))

describe('list', () => {
  test('has all 576 pairs in the letters of the user', () => {
    const sections = pairSections(OWN)
    expect(sections.flatMap((s) => s.pairs)).toHaveLength(576)
    expect(sections.at(-1)!.letter).toBe('Z')
    expect(sections[0].pairs.slice(-2)).toEqual(['AW', 'AZ'])
  })

  test('counts pairs in use, without doubles', () => {
    expect(countFilled(OWN, make({ AB: 'abbey', AA: 'aardvark', AX: 'axe' }))).toBe(1)
  })

  test('finds the exact pair first, then words', () => {
    const pairs = make({ BA: 'bat', AT: 'atom', CB: 'cobalt', BT: 'boot' })
    expect(searchPairs(OWN, pairs, ' ba ')).toEqual(['BA', 'CB'])
    expect(searchPairs(OWN, pairs, 'BOO')).toEqual(['BT'])
    expect(searchPairs(OWN, pairs, 'b')[0]).toBe('BA')
    expect(searchPairs(OWN, pairs, 'b')).toHaveLength(25)
    expect(searchPairs(OWN, pairs, 'xyz')).toEqual([])
  })

  test('finds other pairs with the same word', () => {
    const pairs = make({ CT: 'cat', CA: 'Cat', XC: 'cat' })
    expect(alsoUsedBy(OWN, pairs, 'CT', ' CAT ')).toEqual(['CA'])
    expect(alsoUsedBy(OWN, pairs, 'CT', '')).toEqual([])
  })
})

describe('the next empty pair', () => {
  const filled = (...except: string[]) =>
    make(Object.fromEntries(pairSections(OWN).flatMap(({ pairs }) => pairs).filter((pair) => !except.includes(pair)).map((pair) => [pair, 'word'])))
  test.each<[string, Pairs, string, string | null]>([
    ['is the next one', make({}), 'AB', 'AC'],
    ['is not a double', make({}), 'AZ', 'BA'],
    ['comes after an empty double', make({}), 'BB', 'BC'],
    ['is not one with a word', make({ AC: 'acid', AD: 'adder' }), 'AB', 'AE'],
    ['is in the letters of the user', make({}), 'AW', 'AZ'],
    ['is the first one after the last', make({ AB: 'abbey' }), 'ZW', 'AC'],
    ['can be before this one', filled('BC', 'TA'), 'TA', 'BC'],
    ['is never the same one', filled('TA', 'TT', 'AX'), 'TA', null],
    ['is none when all have a word', filled('AA'), 'TA', null],
  ])('%s', (_, pairs, pair, expected) => {
    expect(nextEmpty(OWN, pairs, pair)).toBe(expected)
  })

  test('is in alphabetical order, whatever the order of the letters on the cube', () => {
    const letters = [...OWN].reverse().join('')
    expect(['AB', 'AZ', 'ZW'].map((pair) => nextEmpty(letters, make({}), pair))).toEqual(['AC', 'BA', 'AB'])
  })
})

describe('saving', () => {
  const db = new Database('pairs')
  afterEach(async () => {
    await db.wipe()
  })

  test('cleans words and notes', async () => {
    await savePairs(db, [{ pair: 'BK', word: '  black   knight ', note: ' chess ' }])
    expect((await readPairs(db)).get('BK')).toMatchObject({ word: 'black knight', note: 'chess' })
  })

  test('refuses an empty word, and clears a pair', async () => {
    await expect(savePairs(db, [{ pair: 'BK', word: ' ', note: '' }])).rejects.toThrow(RangeError)
    await savePairs(db, [{ pair: 'BK', word: 'book', note: '' }])
    await clearPair(db, 'BK')
    expect((await readPairs(db)).size).toBe(0)
  })
})

describe('import', () => {
  const words = (text: string, uses: 'own' | 'speffz' = 'own', pairs: Pairs = new Map()) =>
    previewImport(text, OWN, uses, pairs).added.map(({ pair, word, note }) => [pair, word, note])

  test('reads the usual ways to write a list', () => {
    const list = ['AB abbey', 'ac\tacid\tnote', 'AD;adder;', 'AE, black knight ,"a, ""b"""', 'AF - afro', 'AG: agent', '"AH","ahoy"', '', ' AI  aid, first ']
    expect(words(`\uFEFFpair,word,note\r\n${list.join('\r\n')}`)).toEqual([
      ['AB', 'abbey', ''],
      ['AC', 'acid', 'note'],
      ['AD', 'adder', ''],
      ['AE', 'black knight', 'a, "b"'],
      ['AF', 'afro', ''],
      ['AG', 'agent', ''],
      ['AH', 'ahoy', ''],
      ['AI', 'aid, first', ''],
    ])
  })

  test('translates Speffz letters', () => {
    expect(words('AX,azure\nXA,zap', 'speffz')).toEqual([['AZ', 'azure', ''], ['ZA', 'zap', '']])
  })

  test('explains every row it leaves out', () => {
    const { added, problems } = previewImport(
      ['AY,ayatollah', 'XQ,x-ray', 'CF,', 'CG', 'ABC,abc', 'АВ,кирилица', `AC,${'a'.repeat(61)}`, 'AB,first', 'AB,second'].join('\n'),
      OWN,
      'own',
      new Map(),
    )
    expect(added).toEqual([{ pair: 'AB', word: 'second', note: '' }])
    expect(problems.map(({ line, ...problem }) => [line.slice(0, 9), problem])).toEqual([
      ['AY,ayatol', { reason: 'unknown-letter', letter: 'Y' }],
      ['XQ,x-ray', { reason: 'replaced-letter', letter: 'X', instead: 'Z' }],
      ['CF,', { reason: 'no-word' }],
      ['CG', { reason: 'no-word' }],
      ['ABC,abc', { reason: 'not-a-pair' }],
      ['АВ,кирили', { reason: 'cyrillic' }],
      ['AC,aaaaaa', { reason: 'too-long' }],
      ['AB,first', { reason: 'repeated', pair: 'AB' }],
    ])
  })

  test('tells new, changed and unchanged rows apart, and keeps notes that the list does not have', () => {
    const pairs: Pairs = new Map([
      ['AB', { word: 'abbot', note: 'mine', changedAt: 1 }],
      ['AC', { word: 'acid', note: 'mine', changedAt: 1 }],
      ['AD', { word: 'adder', note: 'mine', changedAt: 1 }],
    ])
    const { added, changed, unchanged } = previewImport('AB abbey\nAC acid\nAD,adder,new note\nAE aero', OWN, 'own', pairs)
    expect(added.map((r) => r.pair)).toEqual(['AE'])
    expect(changed).toMatchObject([
      { pair: 'AB', word: 'abbey', note: 'mine', before: { word: 'abbot' } },
      { pair: 'AD', note: 'new note' },
    ])
    expect(unchanged).toBe(1)
  })

  test('reads back its own export', () => {
    const pairs: Pairs = new Map([
      ['BK', { word: 'black "knight"', note: 'line one\nline two; more, "quoted"', changedAt: 1 }],
      ['AB', { word: 'x, y', note: '', changedAt: 1 }],
      ['AC', { word: '-dash', note: ': odd', changedAt: 1 }],
    ])
    const csv = toCsv(pairs)
    expect(csv.startsWith('\uFEFFpair,word,note\r\nAB,"x, y",\r\n')).toBe(true)
    expect(previewImport(csv, OWN, 'own', pairs)).toEqual({ added: [], changed: [], unchanged: 3, problems: [], leftOut: 0 })
  })

  test('is not confused by quotes that do not belong to CSV', () => {
    expect(words('AB,"never closed\nAC "acid\nAD "adder" snake\nAE 5" disk\n"')).toEqual([
      ['AB', '"never closed', ''],
      ['AC', '"acid', ''],
      ['AD', '"adder" snake', ''],
      ['AE', '5" disk', ''],
    ])
  })

  test('reads a word with a line break in quotes', () => {
    expect(words('AB,"black\nknight",note\nAC,acid')).toEqual([['AB', 'black knight', 'note'], ['AC', 'acid', '']])
  })

  test('keeps the whole note when it contains the separator', () => {
    expect(words('BK, book, a heavy, old one\nBR;bread;;')).toEqual([
      ['BK', 'book', 'a heavy, old one'],
      ['BR', 'bread', ''],
    ])
  })

  test('an empty last column does not erase a note', () => {
    const pairs: Pairs = new Map([['AB', { word: 'abbey', note: 'mine', changedAt: 1 }]])
    expect(previewImport('AB;abbey;', OWN, 'own', pairs)).toMatchObject({ changed: [], unchanged: 1 })
    expect(previewImport('AB;abbot;', OWN, 'own', pairs).changed).toMatchObject([{ word: 'abbot', note: 'mine' }])
  })

  test('reads what Excel and Anki add, and rows that Excel put in one cell', () => {
    const { added, problems } = previewImport('sep=;\n#separator:tab\n#html:true\n;;\n"pair,word,note"\n"AC,acid,"\n"AD,""x, y"",odd"', OWN, 'own', new Map())
    expect(problems).toEqual([])
    expect(added).toEqual([{ pair: 'AC', word: 'acid', note: '' }, { pair: 'AD', word: 'x, y', note: 'odd' }])
  })

  test('says that a letter is not in Speffz', () => {
    expect(previewImport('ZA,zap', OWN, 'speffz', new Map()).problems).toEqual([{ line: 'ZA,zap', reason: 'not-speffz', letter: 'Z' }])
  })

  test('reads files in the encodings of Excel', () => {
    const decode = (...bytes: number[]) => decodeText(new Uint8Array(bytes).buffer)
    expect(decode(0xef, 0xbb, 0xbf, 0x41, 0xd0, 0xba)).toBe('Aк')
    expect(decode(0xff, 0xfe, 0x41, 0, 0x3a, 0x04)).toBe('Aк')
    expect(decode(0xfe, 0xff, 0, 0x41, 0x04, 0x3a)).toBe('Aк')
    expect(decode(0x41, 0x20, 0xea, 0xee, 0xf2)).toBe('A кот')
    expect(decode(0x63, 0x61, 0x66, 0xe9)).toBe('café')
    // One mixed word does not make a Bulgarian file a Western one: "кот CDто маса".
    expect(decode(0xea, 0xee, 0xf2, 0x20, 0x43, 0x44, 0xf2, 0xee, 0x20, 0xec, 0xe0, 0xf1, 0xe0)).toBe('кот CDто маса')
    expect(previewImport('AB,\uFFFD', OWN, 'own', new Map()).problems).toMatchObject([{ reason: 'unreadable' }])
  })

  test('reads a large file fast', () => {
    const started = performance.now()
    previewImport('AB,"abbey\n'.repeat(100_000), OWN, 'own', new Map())
    expect(performance.now() - started).toBeLessThan(3000)
  })
})
