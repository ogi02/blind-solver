import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { SPEFFZ } from '../cube'
import { db } from '../data/db'
import { getLesson } from '../learn/lesson'
import { DEFAULT_USER_SETTINGS } from '../settings/schema'
import { userStore } from '../settings/store'
import { exampleSound, exampleWord, pairsOf, WORDS } from './examples'
import { savePairs } from './pairs'
import { PairWords } from './PairWords'

afterEach(async () => {
  act(() => userStore.set(() => DEFAULT_USER_SETTINGS))
  await db.remove('pair', ['XL', 'XQ', 'ZL', 'LN'])
})
const row = (pair: string) => screen.getByText(pair).parentElement!.textContent
const STORY = 'A story.'

test('the lessons on OP have an example for every pair, and the story has the words in their order', () => {
  const blocks = ['corner/op', 'edge/op'].flatMap((name) => getLesson(name, 'en')!.chapters.flatMap((chapter) => chapter.blocks.flatMap((block) => (block.kind === 'words' ? [block] : []))))
  expect(blocks).toHaveLength(2)
  for (const { type, memo, story } of blocks) {
    const words = pairsOf(memo).map((pair) => exampleWord(pair, SPEFFZ))
    expect(words.every(Boolean)).toBe(true)
    if (type === 'edge') expect(pairsOf(memo).every((pair) => exampleSound(pair, SPEFFZ))).toBe(true)
    else expect(story!.toLowerCase()).toMatch(new RegExp(words.join('.*')))
  }
})

test('no word is an example for two pairs', () => {
  expect(new Set(Object.values(WORDS)).size).toBe(Object.keys(WORDS).length)
})

test('an odd memo ends with a single letter', () => {
  expect(pairsOf('UGO QE')).toEqual(['UG', 'OQ', 'E'])
})

test('corners: example words and their story, until there is a word of the user', async () => {
  render(<PairWords type="corner" memo="IVXLJQ" story={STORY} />)
  expect(row('XL')).toBe('XLextra large shirt')
  expect(screen.getByText(STORY)).toHaveAttribute('lang', 'en')
  await act(() => savePairs(db, [{ pair: 'XL', word: 'xylophone', note: '' }]))
  await screen.findByText('xylophone')
  expect(row('XL')).toBe('XLxylophoneyour word')
  expect(row('IV')).toBe('IVivy')
  expect(screen.queryByText(STORY)).toBeNull()
  expect(screen.getByText(/make a short story of your words/)).toBeVisible()
})

test('a scene in the memory palace: from the words of the user, once there are some', async () => {
  const [block] = getLesson('multiblind', 'en')!.chapters.flatMap(({ blocks }) => blocks.flatMap((one) => (one.kind === 'words' ? [one] : [])))
  const words = pairsOf(block.memo).map((pair) => exampleWord(pair, SPEFFZ))
  expect(words).toEqual(['lion', 'pizza'])
  expect(block.story).toMatch(/lion.*pizza/)
  render(<PairWords type={block.type} memo={block.memo} story={block.story} isScene={block.isScene} />)
  expect(row('LN')).toBe('LNlion')
  expect(screen.getByText(block.story!)).toBeVisible()
  // P is now Z.
  act(() => userStore.set((settings) => ({ ...settings, letters: 'ABCDEFGHIJKLMNOZQRSTUVWX' })))
  expect(row('ZI')).toBe('ZIMake your own word')
  expect(screen.queryByText(block.story!)).toBeNull()
  expect(screen.getByText(/make one scene of your words/)).toBeVisible()
  act(() => userStore.set(() => DEFAULT_USER_SETTINGS))
  await act(() => savePairs(db, [{ pair: 'LN', word: 'lane', note: '' }]))
  await screen.findByText('lane')
  expect(row('LN')).toBe('LNlaneyour word')
  expect(row('PI')).toBe('PIpizza')
  expect(screen.queryByText(block.story!)).toBeNull()
})

test('edges: a sound, and a word', async () => {
  render(<PairWords type="edge" memo="DPXQ" />)
  expect(row('DP')).toBe('DP“dip”or the word: dolphin')
  await act(() => savePairs(db, [{ pair: 'XQ', word: 'exchequer', note: '' }]))
  await screen.findByText('exchequer')
  expect(row('XQ')).toBe('XQ“ex-queue”or the word: exchequeryour word')
})

test('a pair with changed letters has no example, only a word of the user', async () => {
  act(() => userStore.set((settings) => ({ ...settings, letters: 'ABCDEFGHIJKLMNOPQRSTUVWZ' })))
  render(<PairWords type="corner" memo="IVXL" story={STORY} />)
  expect(row('ZL')).toBe('ZLMake your own word')
  expect(row('IV')).toBe('IVivy')
  expect(screen.queryByText(STORY)).toBeNull()
  await act(() => savePairs(db, [{ pair: 'ZL', word: 'zeal', note: '' }]))
  await screen.findByText('zeal')
  expect(row('ZL')).toBe('ZLzealyour word')
})
