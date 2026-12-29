import { useEffect, useState } from 'react'
import { useDeviceSettings } from '../settings/store.ts'

/** Keeps the screen on while `wanted`. Returns whether that works: old browsers and low batteries refuse it. */
export function useWakeLock(wanted: boolean): boolean {
  const [isHeld, setIsHeld] = useState(false)
  useEffect(() => {
    if (!wanted || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let isAsking = false
    let askAgain = false
    let isOver = false
    // Only a convenience, so nobody needs to know when it fails.
    const release = (held: WakeLockSentinel) => void held.release().catch(() => {})
    const request = async () => {
      // The browser lets go whenever the page is hidden.
      if (isOver || document.visibilityState !== 'visible' || (lock && !lock.released)) return
      if (isAsking) {
        askAgain = true
        return
      }
      isAsking = true
      askAgain = false
      try {
        const granted = await navigator.wakeLock.request('screen')
        if (isOver) release(granted)
        else {
          lock = granted
          setIsHeld(!granted.released)
          granted.addEventListener('release', () => {
            if (lock === granted) setIsHeld(false)
          })
        }
      } catch {
        // As above.
      }
      isAsking = false
      // The page was hidden and shown again before the answer came.
      if (askAgain) void request()
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      isOver = true
      document.removeEventListener('visibilitychange', request)
      if (lock) release(lock)
      setIsHeld(false)
    }
  }, [wanted])
  return isHeld
}

/** The same with the user's setting, while a scramble, a solve or a drill is shown. */
export function useScreenOn(isShown = true): boolean {
  const [{ scramble }] = useDeviceSettings()
  return useWakeLock(isShown && scramble.keepAwake)
}
