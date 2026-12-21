import { useLayoutEffect, useRef, type MouseEvent } from 'react'

/** A second tap this soon after a button appeared was meant for the one before it. */
const TOO_SOON = 300

/** Ignores double taps that land on what has just appeared. The keyboard works at once. */
export function useTapGuard(shown: unknown = null) {
  const since = useRef(0)
  useLayoutEffect(() => {
    since.current = performance.now()
  }, [shown])
  return (action: () => void) => (event: MouseEvent) => {
    const isKeyboard = event.detail === 0
    if (isKeyboard || performance.now() - since.current >= TOO_SOON) action()
  }
}
