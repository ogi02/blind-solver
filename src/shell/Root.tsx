import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'
import { UpdateToast } from '../pwa/UpdateToast.tsx'

/** Around every screen, setup included. */
export function Root() {
  const { pathname } = useLocation()

  // The link that was used is gone, so move the focus to the new title. Screen readers announce it.
  const shown = useRef(pathname)
  useEffect(() => {
    if (shown.current === pathname) return
    shown.current = pathname
    document.querySelector('h1')?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <>
      <Outlet />
      <UpdateToast atTop={/^\/(setup|login)/.test(pathname)} />
    </>
  )
}
