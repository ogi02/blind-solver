import { expect, test } from 'vitest'
import { asText, KEPT_SETS, ScrambleDatabase } from './history'

test('keeps the current set and the 20 before it, and a changed set stays one entry', async () => {
  const db = new ScrambleDatabase('test')
  for (let id = 1; id <= 25; id++) await db.save({ id, event: 'mbld', number: id, scrambles: ['R'] })
  await db.save({ id: 25, event: 'mbld', number: 25, scrambles: ['R', 'U'] })
  const sets = await db.list()
  expect(sets.map(({ id }) => id)).toEqual(Array.from({ length: KEPT_SETS }, (_, i) => 25 - i))
  expect(sets[0].scrambles).toEqual(['R', 'U'])
})

test('copies MBLD as numbered lines, and others as they are', () => {
  const set = { id: 1, number: 1, scrambles: ["R U'", 'F2'] }
  expect(asText({ ...set, event: 'mbld' })).toBe("1. R U'\n2. F2")
  expect(asText({ ...set, event: '3bld', scrambles: ['F2'] })).toBe('F2')
})
