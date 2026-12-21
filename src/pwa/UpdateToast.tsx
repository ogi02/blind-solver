import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Toast } from '../components/Toast.tsx'

const CHECK_INTERVAL_MS = 60 * 60 * 1000

/** Reloads this tab into the newest version, activating it first if it is still waiting. */
function reloadIntoUpdate(registration: ServiceWorkerRegistration | undefined) {
  const waiting = registration?.waiting
  if (!waiting) {
    // Another tab already activated the new version.
    window.location.reload()
    return
  }
  waiting.addEventListener('statechange', () => {
    if (waiting.state === 'activated') window.location.reload()
  })
  waiting.postMessage({ type: 'SKIP_WAITING' })
}

/** Offers a new version; a tab never reloads unless its user asks. */
export function UpdateToast() {
  const registration = useRef<ServiceWorkerRegistration>(undefined)
  const lastCheck = useRef(0)
  const {
    needRefresh: [needRefresh, setNeedRefresh],
  } = useRegisterSW({
    onRegisteredSW(_url, registered) {
      registration.current = registered
      lastCheck.current = Date.now()
    },
    // Replaces the plugin's automatic reload when another tab applies the update.
    // This tab now runs old code without its cache, so offer the reload again.
    onNeedReload: () => setNeedRefresh(true),
  })

  // An installed app can stay open for days, and resuming it is not a page load.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState !== 'visible' || !registration.current) return
      if (Date.now() - lastCheck.current < CHECK_INTERVAL_MS) return
      lastCheck.current = Date.now()
      registration.current.update().catch(() => {
        // Offline or a failed download: the next check tries again.
      })
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])

  return (
    <Toast
      message={needRefresh ? 'New version available' : null}
      actionLabel="Reload"
      onAction={() => reloadIntoUpdate(registration.current)}
      dismissLabel="Dismiss"
      onDismiss={() => setNeedRefresh(false)}
    />
  )
}
