import { expect, test } from 'vitest'
import { getLesson } from '../learn/lesson'
import en from './en.json'

const LESSONS = Object.keys(import.meta.glob('../learn/content/*.en.md')).map((path) => /([\w-]+)\.en\.md$/.exec(path)![1])
/** Addresses, moves and names in the code, not shown as text. */
const NOT_TEXT = new Set(['kind', 'id', 'to', 'type', 'edgeMethod', 'cornerMethod', 'setup', 'alg', 'scramble'])

function shownTexts(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (typeof value !== 'object' || value === null) return []
  // Code in a text, such as `R U R'`.
  if ('kind' in value && value.kind === 'alg') return []
  return Object.entries(value).flatMap(([key, part]) => (NOT_TEXT.has(key) && !Array.isArray(value) ? [] : shownTexts(part)))
}
/** Every string of the texts, whatever its key. */
const allTexts = (value: object): string[] => Object.values(value).flatMap((part) => (typeof part === 'string' ? [part] : allTexts(part)))
const saysAlg = (text: string) => /\balgs?\b/i.test(text)

test('the app says "algorithm", never "alg"', () => {
  expect(allTexts(en).filter(saysAlg)).toEqual([])
})

test('the app says "remembered", never "retention"', () => {
  expect(allTexts(en).filter((text) => /retention/i.test(text))).toEqual([])
})

test.each(LESSONS)('the lesson %s says "algorithm", never "alg"', (name) => {
  // The file name of a method has a dash in place of the slash.
  const lesson = getLesson(name.replace('-', '/'), 'en')
  const texts = shownTexts(lesson)
  expect(texts.length).toBeGreaterThan(5)
  expect(texts.filter(saysAlg)).toEqual([])
})

test('finds the word in every kind of text, and not in code or ids', () => {
  const found = shownTexts({ id: 'tip-algs', title: 'Algs', blocks: [{ kind: 'text', spans: [{ kind: 'alg', text: 'alg' }, { kind: 'bold', text: 'An alg.' }] }] })
  expect(found.filter(saysAlg)).toEqual(['Algs', 'An alg.'])
})
