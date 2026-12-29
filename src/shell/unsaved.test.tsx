import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test } from 'vitest'
import { Page } from './Page'
import { showsEntry, watchSaving } from './unsaved'

/** A save that ends when the test says so. */
function save(options?: Parameters<typeof watchSaving>[1]) {
  let end!: { resolve: () => void; reject: () => void }
  const work = new Promise<void>((resolve, reject) => (end = { resolve, reject: () => reject(new DOMException('full', 'QuotaExceededError')) }))
  act(() => watchSaving(work, options))
  const settled = (how: 'resolve' | 'reject') =>
    act(async () => {
      end[how]()
      await new Promise((resolve) => setTimeout(resolve, 5))
    })
  return { works: () => settled('resolve'), fails: () => settled('reject') }
}
const open = (path: string, isReplaced = false) => act(() => showsEntry(`${path} ${Math.random()}`, path, isReplaced))
const isShown = () => screen.queryAllByRole('alert').length === 1

beforeEach(() => {
  open('/start')
  render(<MemoryRouter><Page title="Test">text</Page></MemoryRouter>)
})

test('the last save counts, whichever ends first', async () => {
  const [older, newer] = [save(), save()]
  await newer.fails()
  expect(isShown()).toBe(true)
  await older.works()
  expect(isShown()).toBe(true)
  const [late, last] = [save(), save()]
  expect(isShown()).toBe(false)
  await last.works()
  await late.fails()
  expect(isShown()).toBe(false)
})

test('a failure that comes late is said on the page that "Next" opened, and on no other', async () => {
  let next = save({ opensPage: true })
  open('/learn/b')
  // Another view of the same page.
  open('/learn/b', true)
  await next.fails()
  expect(isShown()).toBe(true)
  open('/learn/b', true)
  expect(isShown()).toBe(true)
  open('/learn/c')
  expect(isShown()).toBe(false)

  next = save({ opensPage: true })
  open('/learn/d')
  open('/pairs')
  await next.fails()
  expect(isShown()).toBe(false)

  // Nothing is opened by closing the card on Home.
  const closing = save()
  open('/train')
  await closing.fails()
  expect(isShown()).toBe(false)
})

test('a failure that is known before the next page is shown goes along with it', async () => {
  await save({ opensPage: true }).fails()
  open('/learn/b')
  expect(isShown()).toBe(true)
  open('/learn/c')
  expect(isShown()).toBe(false)
})
