import { useTranslation } from 'react-i18next'
import { StepByStep } from './Steps.tsx'
import { useMemoViews, type TracedMemo } from './useMemoViews.tsx'

/** Tracing a memo, one step at a time. */
export function MemoPicture(traced: TracedMemo) {
  const { t } = useTranslation()
  return <StepByStep steps={useMemoViews(traced)} label={t('memo.label')} />
}
