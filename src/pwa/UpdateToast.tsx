import { useTranslation } from 'react-i18next'
import { Toast } from '../components/Toast.tsx'
import { useAppUpdate } from './useAppUpdate.ts'

export function UpdateToast({ atTop }: { atTop?: boolean }) {
  const { t } = useTranslation()
  const { available, reload, dismiss } = useAppUpdate()
  return (
    <Toast
      message={available ? t('update.available') : null}
      actionLabel={t('update.reload')}
      onAction={reload}
      dismissLabel={t('update.dismiss')}
      onDismiss={dismiss}
      atTop={atTop}
    />
  )
}
