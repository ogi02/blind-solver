import { createBrowserRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const OTHERS = Array.from({ length: 120 }, (_, index) => `/learn/${index}`)
const routes = ['/', '/learn', '/learn/a', '/learn/b', '/pairs', '/pairs/AB', '/pairs/AC', ...OTHERS].map((path) => ({ path, element: null }))

let router: ReturnType<typeof createBrowserRouter>
let place: typeof import('./place')
/** As after a reload: the history and the session storage stay. */
async function open() {
  router?.dispose()
  vi.resetModules()
  place = await import('./place')
  place.preparePlaces()
  router = createBrowserRouter(routes)
  place.followPlaces(router)
}
const at = () => router.state.location.pathname + router.state.location.search
const key = () => router.state.location.key
const go = (to: string, replace = false) => router.navigate(to, { replace })
const back = async (steps = -1) => {
  const before = key()
  void router.navigate(steps)
  await vi.waitFor(() => expect(key()).not.toBe(before))
}
/** Whether it went back in the history, and where to. */
const goBackTo = async (address: string) => {
  const before = key()
  const isKnown = place.goBackTo(address)
  if (isKnown) await vi.waitFor(() => expect(key()).not.toBe(before))
  return isKnown && at()
}

beforeEach(async () => {
  document.elementFromPoint = () => null
  sessionStorage.clear()
  history.pushState(null, '', '/')
  await open()
})
afterEach(() => vi.restoreAllMocks())

test('goes back over the chapters of a lesson to the page that it was opened from', async () => {
  await go('/learn?x=1')
  place.remember(key(), 'show', 'all')
  for (const address of ['/learn/a', '/learn/a?chapter=2', '/learn/a?chapter=3']) await go(address)
  expect(await goBackTo('/learn')).toBe('/learn?x=1')
  expect(place.recall(key(), 'show')).toBe('all')
})

test('after a reload too, and in an entry that took the place of another', async () => {
  await go('/pairs')
  await go('/pairs/AB')
  await go('/pairs/AC', true)
  await open()
  place.tellOpened('/pairs', 'AC')
  expect(await goBackTo('/pairs')).toBe('/pairs')
  expect(place.openedFrom(key())).toBe('AC')
  // Leaving the list again forgets it.
  await go('/learn')
  await back()
  expect(place.openedFrom(key())).toBeUndefined()
})

test('not past another main page, nor to a page of the same address that was not left for this one', async () => {
  await go('/learn')
  await go('/')
  await go('/learn/a')
  expect(await goBackTo('/learn')).toBe(false)
  expect(await goBackTo('/pairs')).toBe(false)
  await go('/learn/b')
  await back()
  // What was forward is gone.
  await go('/pairs')
  expect(await goBackTo('/learn/b')).toBe(false)
})

test('a page opened by its address has a place of its own, and no page before it', async () => {
  await go('/learn')
  const first = key()
  history.pushState(null, '', '/learn/a')
  await open()
  expect(key()).not.toBe('default')
  expect(await goBackTo('/learn')).toBe(false)
  history.pushState(null, '', '/learn/b')
  const second = key()
  await open()
  expect(new Set([first, second, key()]).size).toBe(3)
})

test('what is open stays when the address of the same page changes, but is new for another page', async () => {
  await go('/learn')
  place.remember(key(), 'show', 'all')
  await go('/learn?x=1', true)
  expect(place.recall(key(), 'show')).toBe('all')
  await go('/pairs', true)
  expect(place.recall(key(), 'show')).toBeUndefined()
})

test('works without the storage, until a reload', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError')
  })
  await go('/learn')
  await go('/learn/a')
  expect(await goBackTo('/learn')).toBe('/learn')
  await go('/learn/a')
  await open()
  expect(await goBackTo('/learn')).toBe(false)
})

test('the storage does not grow without end, and a logout empties it', async () => {
  for (const address of OTHERS) await go(address)
  const stored = () => (JSON.parse(sessionStorage.getItem('blind-learner:places')!) as unknown[]).length
  expect(stored()).toBe(100)
  expect(await goBackTo('/learn/118')).toBe('/learn/118')
  place.forgetPlaces()
  expect(stored()).toBe(1)
  expect(await goBackTo('/learn/117')).toBe(false)
})
