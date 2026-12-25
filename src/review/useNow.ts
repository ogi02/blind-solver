import { useCallback, useEffect, useState } from 'react'

const MINUTE = 60 * 1000

/**
 * The time, for screens that can stay open for days, and a function that looks at the clock again.
 * Follows every minute, when the app is opened again, and when `data` changes: a review from
 * a moment ago must not look like one from the future.
 */
export function useClock(data?: unknown): [now: number, tick: () => void] {
  const [now, setNow] = useState(() => Date.now())
  const tick = useCallback(() => setNow(Date.now()), [])
  useEffect(() => {
    const timer = setTimeout(tick)
    return () => clearTimeout(timer)
  }, [tick, data])
  useEffect(() => {
    const timer = setInterval(tick, MINUTE)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [tick])
  return [now, tick]
}

export const useNow = (data?: unknown) => useClock(data)[0]
