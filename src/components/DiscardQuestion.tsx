import { useEffect, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlocker } from 'react-router'
import { secondaryButton } from './controls.tsx'
import { dangerButton, Dialog } from './Dialog.tsx'

type DiscardQuestionProps = {
  /** Whether something would be lost. */
  isChanged: boolean
  /** Set to true just before leaving after a save, which the screen may not show yet. */
  mayLeave: RefObject<boolean>
  text: string
}

/** Asks before leaving the page, however that happens. On a reload or when closing, the browser asks. */
export function DiscardQuestion({ isChanged, mayLeave, text }: DiscardQuestionProps) {
  const { t } = useTranslation()
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isChanged && !mayLeave.current && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (!isChanged) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [isChanged])
  if (blocker.state !== 'blocked') return null
  return (
    <Dialog title={t('pairs.unsavedTitle')} onClose={() => blocker.reset()}>
      <p className="text-sm text-muted">{text}</p>
      <div className="flex gap-2.5">
        <button type="button" className={`${secondaryButton} flex-1`} onClick={() => blocker.reset()}>
          {t('pairs.keepEditing')}
        </button>
        <button type="button" className={`${dangerButton} flex-1`} onClick={() => blocker.proceed()}>
          {t('pairs.discard')}
        </button>
      </div>
    </Dialog>
  )
}
