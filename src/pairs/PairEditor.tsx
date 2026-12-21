import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlocker, useNavigate } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { dangerButton, Dialog } from '../components/Dialog.tsx'
import { useIsWide } from '../components/useIsWide.ts'
import { db } from '../data/db.ts'
import { IdeaPicker } from '../ideas/IdeaPicker.tsx'
import { dayOf } from '../review/days.ts'
import { formatDays } from '../review/format.ts'
import { useReviews } from '../review/logs.ts'
import { pairCardId } from '../review/pairCards.ts'
import { getProgress } from '../review/schedule.ts'
import { useNow } from '../review/useNow.ts'
import { useUserSettings } from '../settings/store.ts'
import { alsoUsedBy, cleanWord, clearPair, MAX_NOTE, MAX_WORD, savePairs, usePairs } from './pairs.ts'

const field = 'w-full rounded-button border border-border bg-surface px-4'

/** Give it `key={pair}`, so that every pair starts with its own text. */
export function PairEditor({ pair }: { pair: string }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const isWide = useIsWide()
  const [{ letters, cards: cardSettings }] = useUserSettings()
  const pairs = usePairs()
  const reviews = useReviews()
  const now = useNow()
  // Only what was typed here; the rest follows the database, which a sync can change.
  const [draft, setDraft] = useState<{ word?: string; note?: string }>({})
  const [message, setMessage] = useState<'saved' | 'no-word' | 'failed' | null>(null)
  const [isClearing, setClearing] = useState(false)
  const wordInput = useRef<HTMLInputElement>(null)

  const stored = pairs?.get(pair)
  const word = draft.word ?? stored?.word ?? ''
  const note = draft.note ?? stored?.note ?? ''
  const isChanged = cleanWord(word) !== (stored?.word ?? '') || note.trim() !== (stored?.note ?? '')

  const mayLeave = useRef(false)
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

  if (!pairs) return null
  const others = alsoUsedBy(letters, pairs, pair, word)
  const progressWith = (answer: string) => {
    const id = pairCardId(pair)
    return getProgress([{ id, answer }], reviews ?? [], cardSettings.retention).get(id)
  }
  const card = stored && progressWith(stored.word)
  const startsOver = card !== undefined && cleanWord(word) !== '' && !progressWith(word)

  const leave = () => {
    mayLeave.current = true
    void navigate('/pairs', { replace: true, state: { edited: pair, keepFocus: true } })
  }
  /** Phones go back to the list. Wide screens show it already. */
  const finish = () => {
    if (!isWide) return leave()
    setDraft({})
    setMessage('saved')
  }
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!cleanWord(word)) {
      setMessage('no-word')
      wordInput.current?.focus()
      return
    }
    try {
      if (isChanged) await savePairs(db, [{ pair, word, note }])
      finish()
    } catch {
      setMessage('failed')
    }
  }
  const clear = async () => {
    setClearing(false)
    try {
      await clearPair(db, pair)
      finish()
    } catch {
      setMessage('failed')
    }
  }
  const edit = (changes: typeof draft) => {
    setDraft((current) => ({ ...current, ...changes }))
    setMessage(null)
  }

  return (
    <form onSubmit={(event) => void save(event)} noValidate className="flex flex-col gap-4.5">
      <div className="flex items-center gap-4">
        <h2 data-page-title={isWide || undefined} tabIndex={-1} className="font-mono text-[56px] leading-none font-bold tracking-[8px] outline-none">
          {pair}
        </h2>
        {card && (
          <p className="text-[13px] leading-[19px] text-muted">
            {t('pairs.card', {
              count: card.outcomes.length,
              when: formatDays(i18n.language, Math.max(0, dayOf(card.due) - dayOf(now))),
            })}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="word" className="text-sm font-medium">
          {t('pairs.word')}
        </label>
        <input
          ref={wordInput}
          id="word"
          lang="en"
          autoComplete="off"
          autoCapitalize="none"
          maxLength={MAX_WORD}
          value={word}
          onChange={(event) => edit({ word: event.target.value })}
          aria-invalid={message === 'no-word'}
          aria-describedby="word-hint"
          className={`${field} h-13 text-[17px]`}
        />
        <p id="word-hint" role="status" className="text-[13px] leading-[19px] text-muted empty:hidden">
          {message === 'no-word' ? (
            <span className="text-danger">{t('pairs.noWord')}</span>
          ) : (
            others.length > 0 && t('pairs.alsoUsedBy', { pairs: others.join(', ') })
          )}
        </p>
        {startsOver && (
          <p role="status" className="text-[13px] leading-[19px] text-muted">
            {t('pairs.startsOver')}
          </p>
        )}
      </div>
      <IdeaPicker pair={pair} word={word} letters={letters} pairs={pairs} onPick={(idea) => edit({ word: idea })} />
      <div className="flex flex-col gap-2">
        <label htmlFor="note" className="text-sm font-medium">
          {t('pairs.note')} <span className="font-normal text-muted">{t('pairs.optional')}</span>
        </label>
        <textarea
          id="note"
          rows={3}
          maxLength={MAX_NOTE}
          value={note}
          onChange={(event) => edit({ note: event.target.value })}
          className={`${field} resize-none py-3 text-base`}
        />
      </div>
      {stored && (
        <button type="button" className="min-h-11 self-start text-sm font-semibold text-danger" onClick={() => setClearing(true)}>
          {t('pairs.clear')}
        </button>
      )}
      {/* Above the navigation on phones, where the thumb is. */}
      <div className="sticky bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] -mx-5 border-t border-surface-2 bg-bg px-5 py-3 lg:bottom-0 lg:mx-0 lg:border-0 lg:px-0">
        <p role="status" className={`text-sm empty:hidden mb-2 ${message === 'failed' ? 'text-danger' : 'text-accent-text'}`}>
          {(message === 'saved' || message === 'failed') && t(`pairs.${message}`)}
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            className={`${secondaryButton} flex-1`}
            onClick={() => {
              setDraft({})
              setMessage(null)
              if (!isWide) leave()
            }}
          >
            {t('common.cancel')}
          </button>
          <button type="submit" className={`${primaryButton} flex-2`}>
            {t('pairs.save')}
          </button>
        </div>
      </div>

      {isClearing && (
        <Dialog title={t('pairs.clearTitle', { pair })} onClose={() => setClearing(false)}>
          <p className="text-sm text-muted">{t('pairs.clearText')}</p>
          <div className="flex gap-2.5">
            <button type="button" className={`${secondaryButton} flex-1`} onClick={() => setClearing(false)}>
              {t('common.cancel')}
            </button>
            <button type="button" className={`${dangerButton} flex-1`} onClick={() => void clear()}>
              {t('pairs.clear')}
            </button>
          </div>
        </Dialog>
      )}
      {blocker.state === 'blocked' && (
        <Dialog title={t('pairs.unsavedTitle')} onClose={() => blocker.reset()}>
          <p className="text-sm text-muted">{t('pairs.unsavedText', { pair })}</p>
          <div className="flex gap-2.5">
            <button type="button" className={`${secondaryButton} flex-1`} onClick={() => blocker.reset()}>
              {t('pairs.keepEditing')}
            </button>
            <button type="button" className={`${dangerButton} flex-1`} onClick={() => blocker.proceed()}>
              {t('pairs.discard')}
            </button>
          </div>
        </Dialog>
      )}
    </form>
  )
}
