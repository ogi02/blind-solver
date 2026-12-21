import { useSyncExternalStore } from 'react'

/** The `lg` breakpoint, for screens that show something else there and not only another layout. */
const query = () => window.matchMedia('(min-width: 1280px)')

const subscribe = (listener: () => void) => {
  const media = query()
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}

export const useIsWide = () => useSyncExternalStore(subscribe, () => query().matches)
