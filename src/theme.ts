import type { ThemeSetting } from './settings/schema.ts'
import { deviceStore } from './settings/store.ts'

const THEME_COLOR = { light: '#F4F6F9', dark: '#0E1116' }

function applyTheme(setting: ThemeSetting, systemIsDark: boolean) {
  const theme = setting === 'auto' ? (systemIsDark ? 'dark' : 'light') : setting
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
}

/** Applies the theme setting, and keeps following it and the system. Returns a cleanup function. */
export function startTheme(): () => void {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  const update = () => applyTheme(deviceStore.get().theme, query.matches)
  update()
  query.addEventListener('change', update)
  const unsubscribe = deviceStore.subscribe(update)
  return () => {
    query.removeEventListener('change', update)
    unsubscribe()
  }
}
