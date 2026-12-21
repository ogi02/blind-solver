import i18n from 'i18next'
import { expect, test } from 'vitest'
import { deviceStore } from '../settings/store'
import { detectLanguage } from '.'
import bg from './bg.json'
import en from './en.json'

function flatten(tree: object, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(tree).flatMap(([key, value]) =>
      typeof value === 'string' ? [[prefix + key, value]] : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  )
}

const english = flatten(en)
const bulgarian = flatten(bg)
const placeholders = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort()

test('both languages have the same keys, none empty', () => {
  expect(Object.keys(bulgarian).sort()).toEqual(Object.keys(english).sort())
  expect([...Object.values(english), ...Object.values(bulgarian)].filter((text) => !text.trim())).toEqual([])
})

test('translations use the same placeholders', () => {
  for (const [key, text] of Object.entries(english)) {
    expect(placeholders(bulgarian[key]), key).toEqual(placeholders(text))
  }
})

test('detects Bulgarian, and uses English for everything else', () => {
  expect(['bg', 'bg-BG', 'BG', 'en-US', 'de', 'bgc', '', undefined].map(detectLanguage)).toEqual(
    ['bg', 'bg', 'bg', 'en', 'en', 'en', 'en', 'en'],
  )
})

test('follows the language setting', () => {
  deviceStore.set((s) => ({ ...s, language: 'bg' }))
  expect(document.documentElement.lang).toBe('bg')
  expect(i18n.t('settings.learningCount', { count: 1 })).toBe('1 метод')
  expect(i18n.t('settings.learningCount', { count: 5 })).toBe('5 метода')
  deviceStore.set((s) => ({ ...s, language: 'en' }))
  expect(document.documentElement.lang).toBe('en')
  expect(i18n.t('nav.home')).toBe('Home')
})
