import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useWakeLock } from './useWakeLock'

class Lock extends EventTarget {
  released = false
  release = vi.fn(async () => {
    this.released = true
    this.dispatchEvent(new Event('release'))
  })
}
let locks: Lock[]
let request: ReturnType<typeof vi.fn<() => Promise<Lock>>>
let visibility: DocumentVisibilityState
const held = () => locks.filter(({ released }) => !released).length
const settle = () => act(async () => {})
const show = async (state: DocumentVisibilityState) => {
  visibility = state
  // The browser takes it back.
  if (state === 'hidden') for (const lock of locks) if (!lock.released) await act(() => lock.release())
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
}

beforeEach(() => {
  locks = []
  visibility = 'visible'
  request = vi.fn(async () => {
    const lock = new Lock()
    locks.push(lock)
    return lock
  })
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
})
afterEach(() => {
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'wakeLock')
})

test('on while wanted, again after the page was hidden, and off afterwards', async () => {
  const { result, rerender, unmount } = renderHook(({ wanted }) => useWakeLock(wanted), { initialProps: { wanted: false } })
  await settle()
  expect(request).not.toHaveBeenCalled()
  rerender({ wanted: true })
  await settle()
  expect([result.current, held()]).toEqual([true, 1])
  await show('hidden')
  expect([result.current, held()]).toEqual([false, 0])
  await show('visible')
  expect([result.current, held()]).toEqual([true, 1])
  // Nothing new while it is held.
  await show('visible')
  expect(request).toHaveBeenCalledTimes(2)
  unmount()
  expect(held()).toBe(0)
  await show('visible')
  expect(request).toHaveBeenCalledTimes(2)
})

test('refused, or missing: nothing breaks, and it is asked for again when the page comes back', async () => {
  request.mockRejectedValueOnce(new DOMException('low battery', 'NotAllowedError'))
  const { result, unmount } = renderHook(() => useWakeLock(true))
  await settle()
  expect(result.current).toBe(false)
  await show('hidden')
  await show('visible')
  expect(result.current).toBe(true)
  locks[0].release.mockRejectedValueOnce(new Error('gone'))
  unmount()
  await settle()

  Reflect.deleteProperty(navigator, 'wakeLock')
  expect(renderHook(() => useWakeLock(true)).result.current).toBe(false)
})

test('hidden and shown, or left, before the browser has answered: one lock at most, and none stays', async () => {
  const answers: (() => void)[] = []
  const grant = request.getMockImplementation()!
  request.mockImplementation(() => new Promise<Lock>((resolve, reject) => answers.push(() => (visibility === 'visible' ? grant().then(resolve) : reject(new Error('hidden'))))))
  const { result, unmount } = renderHook(() => useWakeLock(true))
  await show('hidden')
  answers.shift()!()
  await show('visible')
  await settle()
  answers.shift()!()
  await settle()
  await settle()
  expect([result.current, held()]).toEqual([true, 1])
  await show('hidden')
  await show('visible')
  unmount()
  answers.shift()!()
  await settle()
  await settle()
  expect(held()).toBe(0)
})
