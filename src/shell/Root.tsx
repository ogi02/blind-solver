import { useEffect, useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router'
import { UpdateToast } from '../pwa/UpdateToast.tsx'
import { showPlace } from './place.ts'
import { showsEntry } from './unsaved.ts'
import { hasShownItemFocus, Place } from './usePlace.ts'

/** Around every screen, setup included. */
export function Root() {
  const { key, pathname, state } = useLocation() as { key: string; pathname: string; state: { keepFocus?: boolean } | null }
  const action = useNavigationType()
  const isBack = action === 'POP'
  useLayoutEffect(showPlace, [key])
  useLayoutEffect(() => showsEntry(key, pathname, action === 'REPLACE'), [key, pathname, action])
  // For screens that focus something better by themselves.
  const keepFocus = state?.keepFocus

  // The link that was used is gone, so move the focus to the new title. Screen readers announce it.
  const shown = useRef(pathname)
  useEffect(() => {
    if (shown.current === pathname) return
    shown.current = pathname
    // After going back in the history nothing may have the focus, so then the title gets it too.
    if (keepFocus && document.activeElement !== document.body) return
    // What a screen leads back to, however it was reached again.
    if (hasShownItemFocus()) return
    // The last one, because a screen can show details next to a list.
    const titles = document.querySelectorAll<HTMLElement>('h1, [data-page-title]')
    titles[titles.length - 1]?.focus({ preventScroll: true })
  }, [pathname, keepFocus])

  return (
    <Place value={{ entry: key, isBack, scope: '' }}>
      <Outlet />
      <UpdateToast
        atTop={/^\/(welcome|setup|login|review|drill\/|train\/\w+\/(?!3style$))/.test(pathname)}
        // With a cube in the other hand, nothing comes over the buttons (#133).
        isHeld={/^\/scramble(\/|$)/.test(pathname)}
      />
    </Place>
  )
}
