// The names of the six cube colours in every form that the texts need. No other text names a colour: a lesson
// writes {colour:U}, the colour of the U face as the user holds the cube (lesson.ts).
import type { Colour } from '../settings/schema.ts'

const BULGARIAN_FORMS = ['neuter', 'theNeuter', 'masculine', 'theMasculine', 'theFeminine', 'plural'] as const
/** `with` is the preposition and the name; `a` is the name after an indefinite article. */
export const COLOUR_FORMS = [...BULGARIAN_FORMS, 'with', 'a'] as const
export type ColourForm = (typeof COLOUR_FORMS)[number]

const ENGLISH: Record<Colour, string> = { white: 'white', yellow: 'yellow', green: 'green', blue: 'blue', red: 'red', orange: 'orange' }

/** In the order of `BULGARIAN_FORMS`. */
const BULGARIAN: Record<Colour, readonly string[]> = {
  white: ['бяло', 'бялото', 'бял', 'белия', 'бялата', 'бели'],
  yellow: ['жълто', 'жълтото', 'жълт', 'жълтия', 'жълтата', 'жълти'],
  green: ['зелено', 'зеленото', 'зелен', 'зеления', 'зелената', 'зелени'],
  blue: ['синьо', 'синьото', 'син', 'синия', 'синята', 'сини'],
  red: ['червено', 'червеното', 'червен', 'червения', 'червената', 'червени'],
  orange: ['оранжево', 'оранжевото', 'оранжев', 'оранжевия', 'оранжевата', 'оранжеви'],
}

function bulgarian(colour: Colour, form: ColourForm) {
  const name = BULGARIAN[colour][0]
  if (form === 'with') return `${/^[сз]/.test(name) ? 'със' : 'с'} ${name}`
  // There is no indefinite article.
  if (form === 'a') return name
  return BULGARIAN[colour][BULGARIAN_FORMS.indexOf(form)]
}

function english(colour: Colour, form: ColourForm) {
  const name = ENGLISH[colour]
  if (form === 'with') return `with ${name}`
  if (form === 'a') return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`
  return name
}

/** English has one form for all the Bulgarian ones. The neuter is also the name of the colour itself. */
export const colourWord = (language: string, colour: Colour, form: ColourForm = 'neuter') => (language === 'bg' ? bulgarian : english)(colour, form)

export const capitalized = (text: string) => text[0].toUpperCase() + text.slice(1)
