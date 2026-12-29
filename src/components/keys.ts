// What the keys do, in the drills, the flashcards and everything that goes step by step.
import { useEffect } from 'react'
import type { Grade } from '../review/logs.ts'

export type KeyActions = {
  /** The left arrow. */
  back?: () => void
  /** The right arrow. */
  next?: () => void
  /** The down arrow. */
  show?: () => void
  /** Space and Enter, unless a button or link has the focus: then they press that. */
  main?: () => void
  /** The digits of the grades. */
  grade?: { grades: readonly Grade[]; onGrade: (grade: Grade) => void }
}

function actionFor(key: string, { back, next, show, main, grade }: KeyActions): (() => void) | undefined {
  switch (key) {
    case 'ArrowLeft':
      return back
    case 'ArrowRight':
      return next
    case 'ArrowDown':
      return show
    case ' ':
    case 'Enter':
      return main
  }
  const digit = grade?.grades.find((value) => `${value}` === key)
  return digit && (() => grade!.onGrade(digit))
}

/** Text fields, and choices such as radio buttons and lists, have their own use for the keys. */
const isInField = (target: Element) => target.closest('input, textarea, select') !== null

/** Returns whether the key is taken, so that the browser does nothing with it. */
function handleKey(event: KeyboardEvent, actions: KeyActions): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false
  const target = event.target instanceof Element ? event.target : document.body
  if (isInField(target) || document.querySelector('dialog[open]')) return false
  const isPress = event.key === ' ' || event.key === 'Enter'
  const isOnControl = isPress && target.closest('button, a') !== null
  const action = actionFor(event.key, actions)
  // A key that is held down counts once, also on a button.
  if (event.repeat) return isOnControl || action !== undefined
  if (isOnControl || !action) return false
  action()
  return true
}

/** The keys for what is on the screen. `isMeant` is asked at every key, for one of several things on a page. */
export function useKeys(actions: KeyActions, isMeant?: () => boolean) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((!isMeant || isMeant()) && handleKey(event, actions)) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
}
