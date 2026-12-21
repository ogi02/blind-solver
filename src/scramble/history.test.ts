import { expect, test } from 'vitest'
import { asText, previousSets, ScrambleDatabase } from './history'

test('keeps the 20 sets before the current one, and a changed set stays one entry', async () => {
  const db = new ScrambleDatabase('test')
  for (let id = 1; id <= 25; id++) await db.save({ id, event: 'mbld', number: id, scrambles: ['R'] })
  await db.save({ id: 25, event: 'mbld', number: 25, scrambles: ['R', 'U'] })
  const sets = await db.list()
  expect(sets.map(({ id }) => id)).toEqual(Array.from({ length: 21 }, (_, i) => 25 - i))
  expect(sets[0].scrambles).toEqual(['R', 'U'])
})

test('keeps the current set of every event, however many of another one follow', async () => {
  const db = new ScrambleDatabase('events')
  await db.save({ id: 1, event: 'mbld', number: 1, scrambles: ['R'] })
  await db.save({ id: 2, event: 'mbld', number: 2, scrambles: ['R'] })
  await db.save({ id: 3, event: '5bld', number: 1, scrambles: ['R'] })
  for (let id = 4; id <= 40; id++) await db.save({ id, event: '3bld', number: id, scrambles: ['R'] })
  const sets = await db.list()
  // Not the older MBLD set.
  expect(sets.slice(-2).map(({ id }) => id)).toEqual([3, 2])
  expect(previousSets(sets)).toHaveLength(20)
})

test('copies MBLD as numbered lines, and others as they are', () => {
  const set = { id: 1, number: 1, scrambles: ["R U'", 'F2'] }
  expect(asText({ ...set, event: 'mbld' })).toBe("1. R U'\n2. F2")
  expect(asText({ ...set, event: '3bld', scrambles: ['F2'] })).toBe('F2')
})
