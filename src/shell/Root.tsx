import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { UpdateToast } from '../pwa/UpdateToast.tsx'

/** Around every screen, setup included. */
export function Root() {
  const { pathname, state } = useLocation() as { pathname: string; state: { keepFocus?: boolean } | null }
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
    if (document.activeElement?.hasAttribute('data-return')) return
    // The last one, because a screen can show details next to a list.
    const titles = document.querySelectorAll<HTMLElement>('h1, [data-page-title]')
    titles[titles.length - 1]?.focus({ preventScroll: true })
  }, [pathname, keepFocus])

  return (
    <>
      <Outlet />
      <ScrollRestoration />
      <UpdateToast
        atTop={/^\/(welcome|setup|login|review|drill\/|train\/\w+\/(?!3style$))/.test(pathname)}
        // With a cube in the other hand, nothing comes over the buttons (#133).
        isHeld={/^\/scramble(\/|$)/.test(pathname)}
      />
    </>
  )
}
