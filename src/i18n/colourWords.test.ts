import { expect, test } from 'vitest'
import { FACES } from '../cube/geometry'
import { COLOURS } from '../settings/schema'
import bg from './bg.json'
import { capitalized, COLOUR_FORMS, colourWord } from './colourWords'
import en from './en.json'

const lessons = import.meta.glob<string>('../learn/content/*.md', { query: '?raw', import: 'default', eager: true })

/** Whole words only: "бележка" and "синхронизирай" are no colours. */
const NAMES = {
  en: /\b(?:white|yellow|green|blue|red|orange)s?\b/giu,
  bg: /(?<!\p{L})(?:(?:бял|жълт|зелен|червен|оранжев)(?:а|о|и|ия|ият|ата|ото|ите)?|бел(?:и|ия|ият|ите)|син(?:я|ьо|и|ия|ият|ята|ьото|ите)?)(?!\p{L})/giu,
}
const named = (text: string) => [...text.matchAll(NAMES.en), ...text.matchAll(NAMES.bg)].map(([word]) => word)

test('finds a colour in every form, and nothing else', () => {
  for (const language of ['en', 'bg']) {
    for (const colour of COLOURS) {
      for (const form of COLOUR_FORMS) {
        const word = colourWord(language, colour, form)
        for (const text of [word, capitalized(word)]) expect(named(`(${text}).`), text).toHaveLength(1)
      }
    }
  }
  expect(named('Белите центрове и белият стикер. The whites.')).toEqual(['whites', 'Белите', 'белият'])
  expect(named('Отбележи, забележи, бележка, синхронизирай, covered, stored, {colour:U} and {Colour:U theNeuter}')).toEqual([])
})

const unread = (text: string) => [...text.matchAll(/^#.*$|\*\*[^*]+\*\*|`[^`]+`/gm)].map(([part]) => part).filter((part) => /\{colour/i.test(part))

test('finds a placeholder where it is not replaced', () => {
  expect(unread('## id: The {colour:U} face\n**{Colour:U}** and `{colour:F}`, but {colour:U} **is** read')).toHaveLength(3)
})

test.each(Object.entries(lessons))('%s names a colour only through its face', (_, text) => {
  expect(named(text)).toEqual([])
  const placeholders = [...text.matchAll(/\{([^}]*olour[^}]*)\}/g)].map(([, inside]) => inside)
  const allowed = new RegExp(`^[cC]olour:[${FACES.join('')}](?: (?:${COLOUR_FORMS.join('|')}))?$`)
  expect(placeholders.filter((inside) => !allowed.test(inside))).toEqual([])
  // A placeholder in a title, in bold text or in an alg would be shown as it is.
  expect(unread(text)).toEqual([])
})

test('no other text names a colour', () => {
  expect(named(JSON.stringify(en))).toEqual([])
  expect(named(JSON.stringify(bg))).toEqual([])
})

test('Bulgarian and English forms', () => {
  expect(COLOURS.map((colour) => colourWord('bg', colour, 'with'))).toEqual(['с бяло', 'с жълто', 'със зелено', 'със синьо', 'с червено', 'с оранжево'])
  expect(COLOURS.map((colour) => colourWord('en', colour, 'a'))).toEqual(['a white', 'a yellow', 'a green', 'a blue', 'a red', 'an orange'])
  expect(COLOUR_FORMS.map((form) => colourWord('bg', 'blue', form))).toEqual(['синьо', 'синьото', 'син', 'синия', 'синята', 'сини', 'със синьо', 'синьо'])
})
