import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { closeLastImport, undoLastImport, useLastImport } from '../data/lastImport.ts'

const buttonClass = 'min-h-11 min-w-11 shrink-0 rounded-chip px-3 font-semibold focus-visible:outline-bg'
/** What had the focus goes away. */
const focusTitle = () => document.querySelector<HTMLElement>('[data-page-title]')?.focus()

/** What the last import did, with "Undo", if it was into `target`. In the page and not over it, because it stays. */
export function ImportMessage({ target }: { target: string }) {
  const { t } = useTranslation()
  const last = useLastImport()
  // Screen readers only announce changes to an element that is already there.
  const [isReady, setReady] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 100)
    return () => clearTimeout(timer)
  }, [])
  const isUndone = last?.status === 'undone'
  useEffect(() => (isUndone ? closeLastImport : undefined), [isUndone])

  if (last?.target !== target) return null
  const { status, count, leftOut } = last
  const message =
    status === 'undone'
      ? t('import.done.undone')
      : status === 'failed'
        ? t('import.done.undoFailed')
        : t(target === 'pairs' ? 'import.done.pairs' : 'import.done.algs', { count }) + (leftOut ? t('import.done.leftOut', { left: leftOut }) : '')
  return (
    <div className="flex items-center gap-2 rounded-button bg-text py-1.5 pr-2 pl-4 text-bg">
      <span role="status" className="sr-only">
        {isReady && message}
      </span>
      <span aria-hidden="true" className="min-w-0 flex-1">
        {message}
      </span>
      {!isUndone && (
        <button
          type="button"
          className={`${buttonClass} underline underline-offset-4`}
          onClick={() => {
            void undoLastImport().then((done) => done && focusTitle())
          }}
        >
          {t('letters.undo')}
        </button>
      )}
      <button
        type="button"
        className={buttonClass}
        aria-label={t('update.dismiss')}
        onClick={() => {
          focusTitle()
          closeLastImport()
        }}
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  )
}
