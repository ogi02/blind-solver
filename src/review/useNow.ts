import { useEffect, useState } from 'react'

const MINUTE = 60 * 1000

/** The time, for screens that can stay open for days. Follows every minute, and when the app is opened again. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const update = () => setNow(Date.now())
    const timer = setInterval(update, MINUTE)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return now
}
