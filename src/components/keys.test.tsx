import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { useKeys, type KeyActions } from './keys'

const act = () => ({ back: vi.fn(), next: vi.fn(), show: vi.fn(), main: vi.fn(), onGrade: vi.fn() })
function Keys({ actions, isMeant }: { actions: KeyActions; isMeant?: () => boolean }) {
  useKeys(actions, isMeant)
  return (
    <>
      <input aria-label="text" />
      <input type="radio" aria-label="choice" />
      <textarea aria-label="long text" />
      <select aria-label="list" />
      <button type="button">button</button>
    </>
  )
}
const setUp = (isMeant?: () => boolean) => {
  const calls = act()
  const { onGrade, ...rest } = calls
  render(<Keys actions={{ ...rest, grade: { grades: [1, 3], onGrade } }} isMeant={isMeant} />)
  return { calls, count: () => Object.values(calls).reduce((sum, { mock }) => sum + mock.calls.length, 0) }
}
/** Returns whether the browser still does something with the key. */
const press = (key: string, options: object = {}, target: Element = document.body) => fireEvent.keyDown(target, { key, ...options })
const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowDown', ' ', 'Enter', '1', '3']

test('every key does its own thing, once while it is held down', () => {
  const { calls, count } = setUp()
  for (const key of KEYS) {
    expect(press(key), key).toBe(false)
    for (let i = 0; i < 5; i++) expect(press(key, { repeat: true }), key).toBe(false)
  }
  expect(count()).toBe(KEYS.length)
  for (const name of ['back', 'next', 'show'] as const) expect(calls[name]).toHaveBeenCalledTimes(1)
  expect(calls.main).toHaveBeenCalledTimes(2)
  expect(calls.onGrade.mock.calls).toEqual([[1], [3]])
  // Not one of the grades, and other keys.
  for (const key of ['2', '4', 'ArrowUp', 'Tab', 'a']) expect(press(key)).toBe(true)
  expect(count()).toBe(KEYS.length)
})

test('nothing in text fields, choices and dialogs, or together with Alt, Ctrl or Cmd', () => {
  const { count } = setUp()
  for (const key of KEYS) {
    for (const name of ['text', 'choice', 'long text', 'list']) expect(press(key, {}, screen.getByLabelText(name)), `${name} ${key}`).toBe(true)
    for (const other of ['altKey', 'ctrlKey', 'metaKey']) expect(press(key, { [other]: true }), other).toBe(true)
  }
  const dialog = document.body.appendChild(document.createElement('dialog'))
  dialog.open = true
  for (const key of KEYS) expect(press(key)).toBe(true)
  dialog.remove()
  expect(count()).toBe(0)
})

test('Space and Enter press the button that has the focus, once; the other keys work there too', () => {
  const { calls, count } = setUp()
  const button = screen.getByRole('button')
  for (const key of [' ', 'Enter']) {
    expect(press(key, {}, button)).toBe(true)
    expect(press(key, { repeat: true }, button)).toBe(false)
  }
  expect(count()).toBe(0)
  press('ArrowLeft', {}, button)
  expect(calls.back).toHaveBeenCalledTimes(1)
})

test('nothing when something else on the page is meant', () => {
  let isMeant = false
  const { count } = setUp(() => isMeant)
  for (const key of KEYS) expect(press(key)).toBe(true)
  isMeant = true
  press('ArrowRight')
  expect(count()).toBe(1)
})
