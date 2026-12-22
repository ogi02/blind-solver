import { afterEach, expect, test, vi } from 'vitest'
import { isStandalone } from './standalone'

const matchMedia = (matches: boolean) => vi.fn((query: string) => ({ matches, media: query }) as MediaQueryList)

afterEach(() => {
  vi.unstubAllGlobals()
  delete (navigator as { standalone?: boolean }).standalone
})

test('a browser tab is not the home-screen app', () => {
  vi.stubGlobal('matchMedia', matchMedia(false))
  expect(isStandalone()).toBe(false)
})

test('the display mode says standalone', () => {
  const media = matchMedia(true)
  vi.stubGlobal('matchMedia', media)
  expect(isStandalone()).toBe(true)
  expect(media).toHaveBeenCalledWith('(display-mode: standalone)')
})

test('iOS says so with navigator.standalone', () => {
  vi.stubGlobal('matchMedia', matchMedia(false))
  Object.defineProperty(navigator, 'standalone', { value: true, configurable: true })
  expect(isStandalone()).toBe(true)
})

test('works without matchMedia', () => {
  vi.stubGlobal('matchMedia', undefined)
  expect(isStandalone()).toBe(false)
})
