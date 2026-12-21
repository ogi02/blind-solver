import { describe, expect, test } from 'vitest'
import { findIdeas, parseWords } from './ideas'
import text from './words.txt?raw'

const list = parseWords(text)
const LATIN = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
const top = (pair: string, count = 8) => findIdeas(list, pair).slice(0, count)

describe('ideas', () => {
  test('every pair of any letters has ideas, each only once', () => {
    for (const first of LATIN) {
      for (const second of LATIN) {
        const ideas = findIdeas(list, first + second)
        expect(ideas.length, first + second).toBeGreaterThanOrEqual(first + second === 'XX' ? 1 : 4)
        expect(new Set(ideas).size, first + second).toBe(ideas.length)
        expect(Math.max(...ideas.map((idea) => idea.length)), first + second).toBeLessThanOrEqual(60)
      }
    }
  })

  test('words that sound like the pair come first', () => {
    expect(top('BK')).toEqual(expect.arrayContaining(['book', 'bike', 'back']))
    expect(top('BR')).toContain('bread')
    expect(top('CT')).toContain('cat')
    // The K is silent, but it is still how the word is written.
    expect(top('KN')).toEqual(expect.arrayContaining(['knee', 'knight']))
  })

  test('a vowel is the first vowel that is heard', () => {
    expect(top('BO')).toContain('boat')
    expect(top('AE', 3)).toContain('apple')
  })

  test('real words come before made-up phrases, and X uses words with "ex"', () => {
    const ideas = findIdeas(list, 'BW')
    expect(ideas.indexOf('bowl')).toBeLessThan(ideas.indexOf('black wall'))
    expect(top('XT', 2)).toEqual(['exit', 'export'])
    expect(top('TX', 40)).toContain('toolbox')
    expect(top('JQ', 1)[0]).toMatch(/^j\w+ q\w+$/)
  })

  test('has no words that nobody wants to see', () => {
    const all = list.words.map(({ word }) => word)
    expect(all.length).toBe(15_000)
    expect(all.filter((word) => /porn|fuck|nigg|\brape|shit|bitch|whore|faggot|suicid|slave|nazi|death|amput|mutilat|anorex|quadri/.test(word))).toEqual([])
    expect(all).not.toContain('john')
  })

  test('made-up phrases are never about people', () => {
    const people = /^(male|female|youth|kin|kid|girl|boy|mom|dad|son|nun|baby|woman|man|lady|monkey|ape|people)$/
    expect(list.nouns.filter((noun) => people.test(noun))).toEqual([])
    expect(top('YY').join()).not.toContain('youth')
  })
})
