import { afterEach, describe, expect, test, vi } from 'vitest'
import { SPEFFZ } from '../cube'
import { Database } from '../data/db'
import { previewImport, toCsv } from './csv'
import { alsoUsedBy, clearPair, countFilled, pairSections, readPairs, savePairs, searchPairs, type Pairs } from './pairs'

const OWN = SPEFFZ.replace('X', 'Z')
const make = (words: Record<string, string>): Pairs =>
  new Map(Object.entries(words).map(([pair, word]) => [pair, { word, note: '', wordAt: 1 }]))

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

describe('saving', () => {
  const db = new Database('pairs')
  afterEach(async () => {
    vi.useRealTimers()
    await db.wipe()
  })

  test('starts the flashcard over only when the word changes', async () => {
    await savePairs(db, [{ pair: 'BK', word: '  black   knight ', note: '' }])
    const first = (await readPairs(db)).get('BK')!
    expect(first).toMatchObject({ word: 'black knight', note: '' })
    await savePairs(db, [{ pair: 'BK', word: 'black knight', note: ' chess ' }])
    expect((await readPairs(db)).get('BK')).toEqual({ ...first, note: 'chess' })
    // Even with a clock that went back.
    vi.useFakeTimers({ toFake: ['Date'], now: 1000 })
    await savePairs(db, [{ pair: 'BK', word: 'book', note: '' }])
    expect((await readPairs(db)).get('BK')!.wordAt).toBeGreaterThan(first.wordAt)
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
      ['AB', { word: 'abbot', note: 'mine', wordAt: 1 }],
      ['AC', { word: 'acid', note: 'mine', wordAt: 1 }],
      ['AD', { word: 'adder', note: 'mine', wordAt: 1 }],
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
      ['BK', { word: 'black "knight"', note: 'line one\nline two; more, "quoted"', wordAt: 1 }],
      ['AB', { word: 'x, y', note: '', wordAt: 1 }],
      ['AC', { word: '-dash', note: ': odd', wordAt: 1 }],
    ])
    const csv = toCsv(pairs)
    expect(csv.startsWith('\uFEFFpair,word,note\r\nAB,"x, y",\r\n')).toBe(true)
    expect(previewImport(csv, OWN, 'own', pairs)).toEqual({ added: [], changed: [], unchanged: 3, problems: [] })
  })

  test('is not confused by an open quote or odd input', () => {
    expect(words('AB,"never closed\nAC acid')).toEqual([['AB', 'never closed AC acid', '']])
    expect(words('AB 5" disk\n"')).toEqual([['AB', '5" disk', '']])
  })
})
