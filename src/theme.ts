export type Theme = 'light' | 'dark'

const THEME_COLOR: Record<Theme, string> = { light: '#F4F6F9', dark: '#0E1116' }

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLOR[theme])
}

/** Applies the system theme and keeps following it. Returns a cleanup function. */
export function followSystemTheme(): () => void {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  const update = () => applyTheme(query.matches ? 'dark' : 'light')
  update()
  query.addEventListener('change', update)
  return () => query.removeEventListener('change', update)
}
