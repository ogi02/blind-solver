import { afterEach, expect, test, vi } from 'vitest'
import { followSystemTheme } from './theme'

afterEach(() => vi.unstubAllGlobals())

test('follows the system theme until cleaned up', () => {
  document.head.innerHTML = '<meta name="theme-color" content="">'
  const query = Object.assign(new EventTarget(), { matches: false })
  vi.stubGlobal('matchMedia', () => query)
  const themeColor = () => document.querySelector('meta')?.getAttribute('content')

  const stop = followSystemTheme()
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(themeColor()).toBe('#F4F6F9')

  query.matches = true
  query.dispatchEvent(new Event('change'))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(themeColor()).toBe('#0E1116')

  stop()
  query.matches = false
  query.dispatchEvent(new Event('change'))
  expect(document.documentElement.dataset.theme).toBe('dark')
})
