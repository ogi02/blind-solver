import { useTranslation } from 'react-i18next'
import type { ScrambleEvent } from './events.ts'

export function useEventName() {
  const { t } = useTranslation()
  return (event: ScrambleEvent) => {
    if (event === 'corners') return t('pieces.corner')
    if (event === 'edges') return t('pieces.edge')
    return event.toUpperCase()
  }
}
