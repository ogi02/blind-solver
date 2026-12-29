import { useTranslation } from 'react-i18next'
import { Toast } from '../components/Toast.tsx'
import { useAppUpdate } from './useAppUpdate.ts'

type UpdateToastProps = {
  atTop?: boolean
  /** Not on this page: the message waits for the next one. */
  isHeld?: boolean
}

export function UpdateToast({ atTop, isHeld }: UpdateToastProps) {
  const { t } = useTranslation()
  const { available, reload, dismiss } = useAppUpdate()
  return (
    <Toast
      message={available && !isHeld ? t('update.available') : null}
      actionLabel={t('update.reload')}
      onAction={reload}
      dismissLabel={t('update.dismiss')}
      onDismiss={dismiss}
      atTop={atTop}
    />
  )
}
