import { useCallback, useEffect, useRef, useState } from 'react'

const CHECK_INTERVAL_MS = 60 * 60 * 1000

/**
 * Registers the service worker and reports new versions. A tab never reloads
 * unless its user asks, also when another tab applies the update.
 */
export function useAppUpdate() {
  const [available, setAvailable] = useState(false)
  const registration = useRef<ServiceWorkerRegistration>(undefined)

  useEffect(() => {
    // The dev server has no service worker.
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const controller = new AbortController()
    const { signal } = controller
    let lastCheck = Date.now()

    const watch = (registered: ServiceWorkerRegistration) => {
      const worker = registered.installing
      worker?.addEventListener(
        'statechange',
        () => {
          // Without an active worker this is the first install, not an update.
          if (worker.state === 'installed' && registered.active) setAvailable(true)
        },
        { signal },
      )
    }

    navigator.serviceWorker
      .register('/sw.js')
      .then((registered) => {
        if (signal.aborted) return
        registration.current = registered
        if (registered.waiting) setAvailable(true)
        watch(registered)
        registered.addEventListener('updatefound', () => watch(registered), { signal })
      })
      .catch((error: unknown) => console.error('Offline support is unavailable', error))

    // Another tab applied the update: this one now runs old code without its cache.
    navigator.serviceWorker.addEventListener('controllerchange', () => setAvailable(true), { signal })

    // An installed app can stay open for days, and resuming it is not a page load.
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.visibilityState !== 'visible' || !registration.current) return
        if (Date.now() - lastCheck < CHECK_INTERVAL_MS) return
        lastCheck = Date.now()
        registration.current.update().catch(() => {
          // Offline or a failed download: the next check tries again.
        })
      },
      { signal },
    )
    return () => controller.abort()
  }, [])

  const reload = useCallback(() => {
    const waiting = registration.current?.waiting
    if (!waiting) {
      // Another tab already activated the new version.
      window.location.reload()
      return
    }
    waiting.addEventListener('statechange', () => {
      if (waiting.state === 'activated') window.location.reload()
    })
    waiting.postMessage({ type: 'SKIP_WAITING' })
  }, [])

  const dismiss = useCallback(() => setAvailable(false), [])

  return { available, reload, dismiss }
}
