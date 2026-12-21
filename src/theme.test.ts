import { afterEach, expect, test, vi } from 'vitest'
import { deviceStore } from './settings/store'
import { startTheme } from './theme'

afterEach(() => vi.unstubAllGlobals())

test('follows the system until a theme is chosen', () => {
  document.head.innerHTML = '<meta name="theme-color" content="">'
  const query = Object.assign(new EventTarget(), { matches: false })
  vi.stubGlobal('matchMedia', () => query)
  const shown = () => [
    document.documentElement.dataset.theme,
    document.querySelector('meta')?.getAttribute('content'),
  ]
  const system = (dark: boolean) => {
    query.matches = dark
    query.dispatchEvent(new Event('change'))
  }
  const choose = (theme: 'light' | 'dark' | 'auto') => deviceStore.set((s) => ({ ...s, theme }))
  const light = ['light', '#F4F6F9']
  const dark = ['dark', '#0E1116']

  const stop = startTheme()
  expect(shown()).toEqual(light)
  system(true)
  expect(shown()).toEqual(dark)
  choose('light')
  expect(shown()).toEqual(light)
  system(false)
  choose('dark')
  expect(shown()).toEqual(dark)
  choose('auto')
  expect(shown()).toEqual(light)

  stop()
  system(true)
  expect(shown()).toEqual(light)
})
