// What can be set, the defaults, and reading stored values safely.
import { EVENTS_3X3, is3x3, MAX_CUBES, SINGLE_EVENTS, type Event3x3, type SingleEvent } from '../scramble/events.ts'
import { isLetterScheme, METHODS, SPEFFZ, type MethodId, type PieceType, type SliceStyle } from '../cube'

/** In the order they are shown in. */
export const PIECE_GROUPS = [
  { id: 'small', types: ['edge', 'corner'] },
  { id: 'big', types: ['wing', 'xcenter', 'tcenter'] },
] as const satisfies { id: string; types: PieceType[] }[]
export const ALL_PIECE_TYPES: readonly PieceType[] = PIECE_GROUPS.flatMap(({ types }) => types)
const BIG_CUBE_TYPES: readonly PieceType[] = PIECE_GROUPS[1].types
export const isBigCubeType = (type: PieceType) => BIG_CUBE_TYPES.includes(type)

/** No method, for people who do not solve big cubes. Clients from before #96 read it as the default method. */
export const NONE = 'none'
export type ActiveMethod = MethodId | typeof NONE

const LANGUAGES = ['en', 'bg'] as const
export type Language = (typeof LANGUAGES)[number]
export const THEMES = ['dark', 'light', 'auto'] as const
export type ThemeSetting = (typeof THEMES)[number]

type ScrambleSettings = {
  /** The one used last, apart from MBLD. */
  event: SingleEvent
  /** The last one of those with a 3x3. */
  last3x3: Event3x3
  /** MBLD was open last. */
  mbld: boolean
  cubes: number
  keepAwake: boolean
}

/** Stays on this device. */
export type DeviceSettings = {
  /** `null` until the first start has picked one. */
  language: Language | null
  theme: ThemeSetting
  setupDone: boolean
  scramble: ScrambleSettings
  /** When this device first had real data: see src/data/protect.ts. */
  dataSince: number | null
  /** When a full backup was last downloaded here. */
  lastExportAt: number | null
  /** When the backup reminder was last closed. */
  backupDismissedAt: number | null
  /** Persistent storage was asked for once. */
  persistAsked: boolean
}

export const COLOURS = ['white', 'yellow', 'green', 'blue', 'red', 'orange'] as const
export type Colour = (typeof COLOURS)[number]
const OPPOSITE: Record<Colour, Colour> = {
  white: 'yellow',
  yellow: 'white',
  green: 'blue',
  blue: 'green',
  red: 'orange',
  orange: 'red',
}
export type Orientation = { top: Colour; front: Colour }
/** The colours that can be in front when `top` is up. */
export const frontColours = (top: Colour) => COLOURS.filter((c) => c !== top && c !== OPPOSITE[top])

export const NEW_CARD_ORDERS = ['filled', 'alphabetical', 'random'] as const
export type NewCardOrder = (typeof NEW_CARD_ORDERS)[number]
export const RETENTIONS = [0.8, 0.85, 0.9, 0.95] as const
export const MAX_NEW_PER_DAY = 999
export type CardSettings = {
  /** For letter pairs, in both directions together. */
  newPerDay: number
  newOrder: NewCardOrder
  /** Also asks for the pair of a word. */
  wordToPair: boolean
  /** The share of cards that should be remembered when they come back. */
  retention: number
}

/** Follows the user's account once there is one. */
export type UserSettings = {
  /** Display letter for each Speffz position. */
  letters: string
  /** The one method used for each piece type. Only the types for big cubes can have none. */
  active: Record<PieceType, ActiveMethod>
  /** Methods shown in Learn and the trainers; always includes the active one. Empty if that is "none". */
  learning: Record<PieceType, MethodId[]>
  orientation: Orientation
  sliceStyle: SliceStyle
  showAdjustedLetters: boolean
  showPositions: boolean
  cards: CardSettings
}

const perPieceType = <T>(value: (type: PieceType) => T) =>
  Object.fromEntries(ALL_PIECE_TYPES.map((type) => [type, value(type)])) as Record<PieceType, T>

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  language: null,
  theme: 'auto',
  setupDone: false,
  scramble: { event: '3bld', last3x3: '3bld', mbld: false, cubes: 8, keepAwake: true },
  dataSince: null,
  lastExportAt: null,
  backupDismissedAt: null,
  persistAsked: false,
}

/**
 * What a missing value means. Many people accepted these and have nothing stored, so they must not
 * change: "none" for big cubes is only the choice at the start of the first setup, which stores it.
 */
export const DEFAULT_USER_SETTINGS: UserSettings = {
  letters: SPEFFZ,
  active: perPieceType((type) => METHODS[type][0].id),
  learning: perPieceType((type) => [METHODS[type][0].id]),
  orientation: { top: 'white', front: 'green' },
  sliceStyle: 'r',
  showAdjustedLetters: true,
  showPositions: false,
  cards: { newPerDay: 20, newOrder: 'filled', wordToPair: false, retention: 0.9 },
}

const asRecord = (value: unknown) =>
  (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
const oneOf = <T>(options: readonly T[], value: unknown, fallback: T) =>
  options.includes(value as T) ? (value as T) : fallback
const asBoolean = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback)
const asTime = (value: unknown) => (Number.isSafeInteger(value) && (value as number) > 0 ? (value as number) : null)
export const isCubeCount = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_CUBES

export function parseDeviceSettings(stored: unknown): DeviceSettings {
  const input = asRecord(stored)
  const defaults = DEFAULT_DEVICE_SETTINGS
  const scramble = asRecord(input.scramble)
  const event = oneOf(SINGLE_EVENTS, scramble.event, defaults.scramble.event)
  return {
    language: oneOf([...LANGUAGES, null], input.language, defaults.language),
    theme: oneOf(THEMES, input.theme, defaults.theme),
    setupDone: asBoolean(input.setupDone, defaults.setupDone),
    scramble: {
      event,
      last3x3: is3x3(event) ? event : oneOf(EVENTS_3X3, scramble.last3x3, defaults.scramble.last3x3),
      mbld: asBoolean(scramble.mbld, defaults.scramble.mbld),
      cubes: isCubeCount(scramble.cubes) ? scramble.cubes : defaults.scramble.cubes,
      keepAwake: asBoolean(scramble.keepAwake, defaults.scramble.keepAwake),
    },
    dataSince: asTime(input.dataSince),
    lastExportAt: asTime(input.lastExportAt),
    backupDismissedAt: asTime(input.backupDismissedAt),
    persistAsked: asBoolean(input.persistAsked, defaults.persistAsked),
  }
}

/**
 * Replaces every missing or invalid value with its default, and keeps the rest.
 * Drops keys it does not know, such as `buffers` from clients before buffers were fixed (#48)
 * and `bigCubeOrder` from before the Execution order setting was removed (#62).
 */
export function parseUserSettings(stored: unknown): UserSettings {
  const input = asRecord(stored)
  const defaults = DEFAULT_USER_SETTINGS
  const methodIds = (type: PieceType) => METHODS[type].map((method) => method.id)

  const storedActive = asRecord(input.active)
  const active = perPieceType((type) =>
    oneOf<ActiveMethod>(isBigCubeType(type) ? [...methodIds(type), NONE] : methodIds(type), storedActive[type], defaults.active[type]),
  )
  const storedLearning = asRecord(input.learning)
  const learning = perPieceType((type) => {
    if (active[type] === NONE) return []
    const list = storedLearning[type]
    return methodIds(type).filter((id) => id === active[type] || (Array.isArray(list) && list.includes(id)))
  })
  const storedOrientation = asRecord(input.orientation)
  const top = oneOf(COLOURS, storedOrientation.top, defaults.orientation.top)
  const storedCards = asRecord(input.cards)
  const isNewPerDay =
    Number.isInteger(storedCards.newPerDay) &&
    (storedCards.newPerDay as number) >= 0 &&
    (storedCards.newPerDay as number) <= MAX_NEW_PER_DAY
  const front = oneOf<Colour | null>(frontColours(top), storedOrientation.front, null)

  return {
    letters: typeof input.letters === 'string' && isLetterScheme(input.letters) ? input.letters : defaults.letters,
    active,
    learning,
    orientation: front ? { top, front } : defaults.orientation,
    sliceStyle: oneOf(['r', '2R'], input.sliceStyle, defaults.sliceStyle),
    showAdjustedLetters: asBoolean(input.showAdjustedLetters, defaults.showAdjustedLetters),
    showPositions: asBoolean(input.showPositions, defaults.showPositions),
    cards: {
      newPerDay: isNewPerDay ? (storedCards.newPerDay as number) : defaults.cards.newPerDay,
      newOrder: oneOf(NEW_CARD_ORDERS, storedCards.newOrder, defaults.cards.newOrder),
      wordToPair: asBoolean(storedCards.wordToPair, defaults.cards.wordToPair),
      retention: oneOf<number>(RETENTIONS, storedCards.retention, defaults.cards.retention),
    },
  }
}

/** Gives the position at `index` a new letter. If another position has it, the two swap. */
export function setLetter(letters: string, index: number, letter: string): string {
  const other = letters.indexOf(letter)
  const result = [...letters]
  if (other >= 0) result[other] = result[index]
  result[index] = letter
  return result.join('')
}

/** Makes a method active, which also adds it to the ones being learned. "None" clears those. */
export function setActive(settings: UserSettings, type: PieceType, id: ActiveMethod): UserSettings {
  return parseUserSettings({ ...settings, active: { ...settings.active, [type]: id } })
}

/** For the first setup: whatever was tried before settling on this method does not count. */
export function setOnlyMethod(settings: UserSettings, type: PieceType, id: ActiveMethod): UserSettings {
  return setActive({ ...settings, learning: { ...settings.learning, [type]: [] } }, type, id)
}

/** What the first setup starts with: no methods for big cubes. */
export const withoutBigCubes = (settings: UserSettings): UserSettings =>
  BIG_CUBE_TYPES.reduce((result, type) => setActive(result, type, NONE), settings)

/** Without an active method, the first one to learn becomes active. */
export function toggleLearning(settings: UserSettings, type: PieceType, id: MethodId): UserSettings {
  if (settings.active[type] === NONE) return setActive(settings, type, id)
  const current = settings.learning[type]
  const next = current.includes(id) ? current.filter((other) => other !== id) : [...current, id]
  return parseUserSettings({ ...settings, learning: { ...settings.learning, [type]: next } })
}

/** With the scrambler at this event. */
export const withEvent = (settings: DeviceSettings, event: SingleEvent): DeviceSettings => ({
  ...settings,
  scramble: { ...settings.scramble, event, mbld: false, ...(is3x3(event) && { last3x3: event }) },
})
