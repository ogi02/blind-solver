import { useRegisterSW } from 'virtual:pwa-register/react'
import { Toast } from '../components/Toast.tsx'

/** Offers a waiting version; never reloads without the user asking. */
export function UpdateToast() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null
  return (
    <Toast
      message="New version available"
      actionLabel="Reload"
      onAction={() => void updateServiceWorker(true)}
      dismissLabel="Dismiss"
      onDismiss={() => setNeedRefresh(false)}
    />
  )
}
