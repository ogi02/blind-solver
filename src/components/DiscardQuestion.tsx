import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlocker } from 'react-router'
import { secondaryButton } from './controls.tsx'
import { dangerButton, Dialog } from './Dialog.tsx'
import { useUnloadQuestion } from './useUnloadQuestion.ts'

type DiscardDialogProps = { text: string; onKeep: () => void; onDiscard: () => void }

export function DiscardDialog({ text, onKeep, onDiscard }: DiscardDialogProps) {
  const { t } = useTranslation()
  return (
    <Dialog title={t('pairs.unsavedTitle')} onClose={onKeep}>
      <p className="text-sm text-muted">{text}</p>
      <div className="flex gap-2.5">
        <button type="button" className={`${secondaryButton} flex-1`} onClick={onKeep}>
          {t('pairs.keepEditing')}
        </button>
        <button type="button" className={`${dangerButton} flex-1`} onClick={onDiscard}>
          {t('pairs.discard')}
        </button>
      </div>
    </Dialog>
  )
}

type DiscardQuestionProps = {
  /** Whether something would be lost. */
  isChanged: boolean
  /** Set to true just before leaving after a save, which the screen may not show yet. */
  mayLeave: RefObject<boolean>
  text: string
}

/** Asks before leaving the page, however that happens. */
export function DiscardQuestion({ isChanged, mayLeave, text }: DiscardQuestionProps) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isChanged && !mayLeave.current && currentLocation.pathname !== nextLocation.pathname,
  )
  useUnloadQuestion(isChanged)
  if (blocker.state !== 'blocked') return null
  return <DiscardDialog text={text} onKeep={() => blocker.reset()} onDiscard={() => blocker.proceed()} />
}
