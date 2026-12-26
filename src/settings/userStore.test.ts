import { afterEach, expect, test, vi } from 'vitest'
import { Database, isStorable } from '../data/db'
import { DEFAULT_USER_SETTINGS } from './schema'
import { createUserStore } from './store'

let count = 0
const open: Database[] = []
const database = () => {
  const db = new Database(`settings-${++count}`)
  open.push(db)
  return db
}
afterEach(() => {
  localStorage.clear()
  for (const db of open.splice(0)) db.close()
})

test('saves each changed setting as its own record', async () => {
  const db = database()
  const store = createUserStore(db)
  await store.start(false)
  store.set((s) => ({ ...s, sliceStyle: '2R' }))
  store.set((s) => ({ ...s, showPositions: true }))
  expect(store.get()).toMatchObject({ sliceStyle: '2R', showPositions: true })
  await vi.waitFor(async () => expect((await db.list('setting')).map(({ id }) => id)).toEqual(['showPositions', 'sliceStyle']))
  const reopened = createUserStore(db)
  await reopened.start(false)
  expect(reopened.get()).toEqual({ ...DEFAULT_USER_SETTINGS, sliceStyle: '2R', showPositions: true })
})

test('follows changes that arrive from the account, also a removal of everything', async () => {
  const db = database()
  const store = createUserStore(db)
  await store.start(false)
  await db.save('setting', [{ id: 'sliceStyle', data: '2R' }])
  await vi.waitFor(() => expect(store.get().sliceStyle).toBe('2R'))
  await db.wipe()
  await vi.waitFor(() => expect(store.get()).toEqual(DEFAULT_USER_SETTINGS))
})

test('moves settings of the previous app version once, without replacing newer ones', async () => {
  const db = database()
  await db.save('setting', [{ id: 'sliceStyle', data: 'r' }])
  localStorage.setItem('blind-learner:settings', '{"sliceStyle":"2R","showPositions":true}')
  const store = createUserStore(db)
  await store.start(false)
  expect(store.get()).toMatchObject({ sliceStyle: 'r', showPositions: true })
  expect(localStorage.getItem('blind-learner:settings')).toBeNull()
  // Newer choices in the account have to win over these.
  expect((await db.records.get(['setting', 'showPositions']))?.updatedAt).toBe(1)
})

test('keeps a change when the app is closed before it is saved', async () => {
  const db = database()
  const store = createUserStore(db)
  await store.start(false)
  const save = vi.spyOn(db, 'save').mockReturnValue(new Promise(() => {}) as never)
  store.set((s) => ({ ...s, sliceStyle: '2R' }))
  save.mockRestore()
  const reopened = createUserStore(db)
  await reopened.start(false)
  expect(reopened.get().sliceStyle).toBe('2R')
  expect(localStorage.length).toBe(0)
})

test('still works when the database cannot be used', async () => {
  const db = database()
  db.close()
  const store = createUserStore(db)
  await store.start(false).catch(() => {})
  store.set((s) => ({ ...s, sliceStyle: '2R' }))
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(store.get().sliceStyle).toBe('2R')
})

test('refuses what the account database cannot store', async () => {
  expect(isStorable('pair', 'AB', { word: 'Жаба 🐸 \\u0000' })).toBe(true)
  expect(isStorable('pair', 'AB', 'a\u0000b')).toBe(false)
  expect(isStorable('pair', 'AB', '\ud83d')).toBe(false)
  expect(isStorable('pair', 'AB', 'я'.repeat(6000))).toBe(false)
  expect(isStorable('pair', '', 'x')).toBe(false)
  await expect(database().save('pair', [{ id: 'AB', data: '\ud83d' }])).rejects.toThrow(RangeError)
})
