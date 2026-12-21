import { useSyncExternalStore } from 'react'

function useMedia(query: string) {
  return useSyncExternalStore(
    (listener) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', listener)
      return () => media.removeEventListener('change', listener)
    },
    () => window.matchMedia(query).matches,
  )
}

/** The `lg` breakpoint, for screens that show something else there and not only another layout. */
export const useIsWide = () => useMedia('(min-width: 1280px)')

/** A touch screen without a mouse, such as a phone: the app shows its own letter pad there. */
export const useIsTouch = () => useMedia('(pointer: coarse)')
