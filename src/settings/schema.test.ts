import { afterEach, describe, expect, test, vi } from 'vitest'
import { SPEFFZ } from '../cube'
import { methodName } from './labels'
import {
  COLOURS,
  DEFAULT_DEVICE_SETTINGS,
  DEFAULT_USER_SETTINGS,
  frontColours,
  NONE,
  parseDeviceSettings,
  parseUserSettings,
  setActive,
  setLetter,
  setOnlyMethod,
  toggleLearning,
  withEvent,
  withoutBigCubes,
} from './schema'
import { createLocalStore } from './store'

const Z_FOR_X = SPEFFZ.replace('X', 'Z')

describe('reading stored settings', () => {
  test.each([[null], ['text'], [[]], [{ active: 'x', learning: 3, orientation: [] }]])(
    'falls back to the defaults for %j',
    (stored) => {
      expect(parseUserSettings(stored)).toEqual(DEFAULT_USER_SETTINGS)
      expect(parseDeviceSettings(stored)).toEqual(DEFAULT_DEVICE_SETTINGS)
    },
  )

  test('keeps valid values next to invalid ones', () => {
    const parsed = parseUserSettings({
      letters: Z_FOR_X,
      active: { edge: 'm2', corner: 'm2' },
      learning: { edge: ['3style', 'nonsense'] },
      orientation: { top: 'yellow', front: 'white' },
      sliceStyle: '2R',
      showPositions: 'yes',
    })
    expect(parsed).toEqual({
      ...DEFAULT_USER_SETTINGS,
      letters: Z_FOR_X,
      active: { ...DEFAULT_USER_SETTINGS.active, edge: 'm2' },
      learning: { ...DEFAULT_USER_SETTINGS.learning, edge: ['m2', '3style'] },
      sliceStyle: '2R',
    })
  })

  test('ignores the buffers that older clients and backups stored', () => {
    const stored = {
      active: { edge: '3style', xcenter: '3style' },
      learning: { tcenter: ['u2', '3style'] },
      buffers: { edge: 'U', corner: 'A', xcenter: 'B' },
    }
    const parsed = parseUserSettings(stored)
    expect(parsed).not.toHaveProperty('buffers')
    expect(parsed).toEqual(parseUserSettings({ active: { edge: '3style' } }))
    expect(parsed.active.edge).toBe('3style')
    // Center commutators are in the backlog (#50), so an old choice falls back to U2.
    expect(parsed.active.xcenter).toBe('u2')
    expect(parsed.learning.tcenter).toEqual(['u2'])
  })

  test('ignores the execution order that older clients and backups stored', () => {
    const parsed = parseUserSettings({ sliceStyle: '2R', bigCubeOrder: ['corner', 'edge', 'wing', 'xcenter', 'tcenter'] })
    expect(parsed).not.toHaveProperty('bigCubeOrder')
    expect(parsed).toEqual({ ...DEFAULT_USER_SETTINGS, sliceStyle: '2R' })
  })

  test('survives a round trip', () => {
    const changed = setActive(toggleLearning(DEFAULT_USER_SETTINGS, 'corner', 'orozco'), 'edge', '3style')
    expect(parseUserSettings(JSON.parse(JSON.stringify(changed)))).toEqual(changed)
  })
})

test('letters stay unique: a taken letter swaps, a free one replaces', () => {
  const swapped = setLetter(SPEFFZ, 0, 'C')
  expect(swapped.slice(0, 4)).toBe('CBAD')
  expect(setLetter(SPEFFZ, 23, 'Z')).toBe(Z_FOR_X)
  expect(setLetter(SPEFFZ, 4, 'E')).toBe(SPEFFZ)
})

test('the active method is always being learned', () => {
  const m2 = setActive(DEFAULT_USER_SETTINGS, 'edge', 'm2')
  expect(m2.learning.edge).toEqual(['op', 'm2'])
  expect(toggleLearning(m2, 'edge', 'op').learning.edge).toEqual(['m2'])
  expect(toggleLearning(m2, 'edge', 'm2').learning.edge).toEqual(['op', 'm2'])
  expect(setOnlyMethod(m2, 'edge', '3style').learning.edge).toEqual(['3style'])
})

test('"none" is only for big cubes, and also clears what is being learned', () => {
  const parsed = parseUserSettings({ active: { edge: 'none', corner: 'none', wing: 'none' }, learning: { wing: ['r2'] } })
  expect(parsed.active).toEqual({ ...DEFAULT_USER_SETTINGS.active, wing: NONE })
  expect(parsed.learning).toEqual({ ...DEFAULT_USER_SETTINGS.learning, wing: [] })
  expect(setActive(DEFAULT_USER_SETTINGS, 'xcenter', NONE).learning.xcenter).toEqual([])
  expect(setActive(DEFAULT_USER_SETTINGS, 'edge', NONE)).toEqual(DEFAULT_USER_SETTINGS)
  expect(parseUserSettings(JSON.parse(JSON.stringify(parsed)))).toEqual(parsed)
})

test('choosing a method to learn for a type without one makes it active', () => {
  const chosen = toggleLearning(withoutBigCubes(DEFAULT_USER_SETTINGS), 'wing', 'r2')
  expect(chosen.active).toEqual({ ...withoutBigCubes(DEFAULT_USER_SETTINGS).active, wing: 'r2' })
  expect(chosen.learning.wing).toEqual(['r2'])
})

test('names methods', () => {
  expect(methodName('edge', '3style')).toBe('3-style')
  expect(methodName('xcenter', 'u2')).toBe('U2')
})

test('every top colour leaves four fronts', () => {
  for (const top of COLOURS) expect(frontColours(top)).toHaveLength(4)
  expect(frontColours('white')).not.toContain('yellow')
})

describe('store', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  test('saves, notifies, and picks up changes from another tab', () => {
    const store = createLocalStore('test', parseDeviceSettings)
    const listener = vi.fn()
    const stop = store.subscribe(listener)
    store.set((s) => ({ ...s, theme: 'dark' }))
    expect(createLocalStore('test', parseDeviceSettings).get().theme).toBe('dark')
    localStorage.setItem('test', '{"theme":"light"}')
    window.dispatchEvent(new StorageEvent('storage', { key: 'test' }))
    expect(store.get().theme).toBe('light')
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }))
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
    store.set((s) => s)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  test('keeps values that a newer version stored', () => {
    localStorage.setItem('test', '{"language":"fr","theme":"light","newSetting":"mine"}')
    const store = createLocalStore('test', parseDeviceSettings)
    expect(store.get()).toEqual({ ...DEFAULT_DEVICE_SETTINGS, theme: 'light' })
    store.set((s) => ({ ...s, setupDone: true }))
    expect(JSON.parse(localStorage.getItem('test')!)).toEqual({
      language: 'fr',
      theme: 'light',
      newSetting: 'mine',
      setupDone: true,
    })
  })

  test('replaces only the scramble settings that are not valid', () => {
    const scramble = { event: '7bld', mbld: true, cubes: 101, keepAwake: false }
    expect(parseDeviceSettings({ scramble }).scramble).toEqual({ event: '3bld', last3x3: '3bld', mbld: true, cubes: 8, keepAwake: false })
  })

  test('knows the last event with a 3x3, also from before it was stored', () => {
    const last = (scramble: object) => parseDeviceSettings({ scramble }).scramble.last3x3
    expect(last({ event: 'corners' })).toBe('corners')
    expect(last({ event: '4bld' })).toBe('3bld')
    expect(last({ event: '4bld', last3x3: '5bld' })).toBe('3bld')
    let settings = withEvent(DEFAULT_DEVICE_SETTINGS, 'edges')
    settings = withEvent(settings, '5bld')
    expect(parseDeviceSettings(settings).scramble).toMatchObject({ event: '5bld', last3x3: 'edges' })
  })

  test('works with broken or blocked storage', () => {
    localStorage.setItem('test', '{broken')
    expect(createLocalStore('test', parseDeviceSettings).get()).toEqual(DEFAULT_DEVICE_SETTINGS)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const store = createLocalStore('test', parseDeviceSettings)
    store.set((s) => ({ ...s, theme: 'dark' }))
    expect(store.get().theme).toBe('dark')
  })
})
