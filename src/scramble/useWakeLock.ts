import { useEffect, useState } from 'react'

/** Keeps the screen on while `wanted`. Returns whether that works: old browsers and low batteries refuse it. */
export function useWakeLock(wanted: boolean): boolean {
  const [isHeld, setIsHeld] = useState(false)
  useEffect(() => {
    if (!wanted || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let isOver = false
    const request = async () => {
      // The browser lets go whenever the page is hidden.
      if (document.visibilityState !== 'visible') return
      try {
        const granted = await navigator.wakeLock.request('screen')
        if (isOver) return void granted.release()
        lock = granted
        setIsHeld(true)
        granted.addEventListener('release', () => {
          if (lock === granted) setIsHeld(false)
        })
      } catch {
        // Only a convenience.
      }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      isOver = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
      setIsHeld(false)
    }
  }, [wanted])
  return isHeld
}
