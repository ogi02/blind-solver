import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import type { Language } from '../settings/schema.ts'
import { deviceStore } from '../settings/store.ts'
import bg from './bg.json'
import en from './en.json'

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof en }
  }
}

/** Bulgarian if it is the browser's preferred language, otherwise English. */
export const detectLanguage = (preferred: string | undefined): Language =>
  /^bg\b/i.test(preferred ?? '') ? 'bg' : 'en'

/** Picks a language on the first start, then follows the setting. */
export function startI18n() {
  if (!deviceStore.get().language) {
    deviceStore.set((settings) => ({ ...settings, language: detectLanguage(navigator.language) }))
  }
  const language = () => deviceStore.get().language ?? 'en'
  void i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, bg: { translation: bg } },
    lng: language(),
    fallbackLng: 'en',
    // Resources are bundled, so the first render already has its texts.
    initAsync: false,
    // React escapes.
    interpolation: { escapeValue: false },
  })
  const apply = () => {
    document.documentElement.lang = language()
    if (i18n.language !== language()) void i18n.changeLanguage(language())
  }
  apply()
  return deviceStore.subscribe(apply)
}
