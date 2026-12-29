// What the editor on the page Pairs and the one over the flashcards show.
import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { MAX_NOTE, MAX_WORD } from './pairs.ts'
import type { PairDraft } from './usePairDraft.ts'

const field = 'w-full rounded-button border border-border bg-surface px-4'

type PairFieldsProps = {
  draft: PairDraft
  heading: ReactNode
  /** What Enter does in the word field, for the keyboard of a phone. */
  enterKey?: 'go'
}

export function PairFields({ draft, heading, enterKey }: PairFieldsProps) {
  const { t } = useTranslation()
  const id = useId()
  const { pair, word, note, message, edit } = draft
  return (
    <>
      {heading}
      <div className="flex flex-col gap-2">
        <span id={`${id}-pair`} hidden>{`${[...pair].join(' ')}:`}</span>
        <label id={`${id}-label`} htmlFor={`${id}-word`} className="self-start text-sm font-medium">
          {t('pairs.word')}
        </label>
        <input
          ref={draft.input}
          id={`${id}-word`}
          aria-labelledby={`${id}-pair ${id}-label`}
          lang="en"
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint={enterKey}
          maxLength={MAX_WORD}
          value={word}
          onChange={(event) => edit({ word: event.target.value })}
          aria-invalid={message === 'no-word'}
          aria-describedby={`${id}-hint`}
          className={`${field} h-13 text-[17px]`}
        />
        <p id={`${id}-hint`} role="status" className="text-[13px] leading-[19px] text-muted empty:hidden">
          {message === 'no-word' ? (
            <span className="text-danger">{t('pairs.noWord')}</span>
          ) : (
            draft.alsoUsedBy.length > 0 && t('pairs.alsoUsedBy', { pairs: draft.alsoUsedBy.join(', ') })
          )}
        </p>
        {draft.startsOver && (
          <p role="status" className="text-[13px] leading-[19px] text-muted">
            {t('pairs.startsOver')}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-note`} className="self-start text-sm font-medium">
          {t('pairs.note')} <span className="font-normal text-muted">{t('pairs.optional')}</span>
        </label>
        <textarea
          id={`${id}-note`}
          rows={3}
          maxLength={MAX_NOTE}
          value={note}
          onChange={(event) => edit({ note: event.target.value })}
          className={`${field} resize-none py-3 text-base`}
        />
      </div>
    </>
  )
}

/** "Saved." or that it failed, next to the buttons. */
export function SaveMessage({ message }: { message: PairDraft['message'] }) {
  const { t } = useTranslation()
  return (
    <p
      // The keyboard of a phone can cover it.
      ref={(element) => void (message === 'failed' && element?.scrollIntoView?.({ block: 'nearest' }))}
      role="status"
      className={`text-sm empty:hidden mb-2 ${message === 'failed' ? 'text-danger' : 'text-accent-text'}`}
    >
      {(message === 'saved' || message === 'failed') && t(`pairs.${message}`)}
    </p>
  )
}
