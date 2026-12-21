import { Toast } from '../components/Toast.tsx'
import { useAppUpdate } from './useAppUpdate.ts'

export function UpdateToast() {
  const { available, reload, dismiss } = useAppUpdate()
  return (
    <Toast
      message={available ? 'New version available' : null}
      actionLabel="Reload"
      onAction={reload}
      dismissLabel="Dismiss"
      onDismiss={dismiss}
    />
  )
}
