import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { dangerButton, Dialog } from '../components/Dialog.tsx'
import { DiscardQuestion } from '../components/DiscardQuestion.tsx'
import { useIsWide } from '../components/useIsWide.ts'
import { db } from '../data/db.ts'
import { dayOf } from '../review/days.ts'
import { formatDays } from '../review/format.ts'
import { useReviews } from '../review/logs.ts'
import { pairCardId } from '../review/pairCards.ts'
import { getProgress } from '../review/schedule.ts'
import { useNow } from '../review/useNow.ts'
import { useTapGuard } from '../review/useTapGuard.ts'
import { useUserSettings } from '../settings/store.ts'
import { useGoBack } from '../shell/usePlace.ts'
import { PairFields, SaveMessage } from './PairFields.tsx'
import { clearPair, nextEmpty, usePairs, type Pairs } from './pairs.ts'
import { ignoreHeldEnter, usePairDraft } from './usePairDraft.ts'

type PairEditorProps = {
  pair: string
  /** Called just before the next empty pair opens, after this one was saved. */
  onSavedToNext: (pair: string, next: string) => void
}

/** Give it `key={pair}`, so that every pair starts with its own text, and its field is announced. */
export function PairEditor(props: PairEditorProps) {
  const pairs = usePairs()
  return pairs && <LoadedEditor {...props} pairs={pairs} />
}

function LoadedEditor({ pair, pairs, onSavedToNext }: PairEditorProps & { pairs: Pairs }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const goBack = useGoBack()
  const isWide = useIsWide()
  const [{ letters, cards: cardSettings }] = useUserSettings()
  const reviews = useReviews()
  const now = useNow()
  const draft = usePairDraft(pair, pairs)
  const { stored, input, isChanged } = draft
  // Whether the pair had no word when it was opened. The buttons do not change while it is saved, or when a sync fills it.
  const [isFilling, setFilling] = useState(!stored)
  const [isClearing, setClearing] = useState(false)
  const mayLeave = useRef(false)
  const guard = useTapGuard()

  // In the same task in which the field of the pair before goes, so that the keyboard of a phone stays open.
  const startsInField = useRef(isFilling)
  useLayoutEffect(() => {
    if (startsInField.current) input.current?.focus()
  }, [input])

  const next = isFilling ? nextEmpty(letters, pairs, pair) : null
  const id = pairCardId(pair)
  const card = stored && !isFilling ? getProgress([{ id, answer: stored.word }], reviews ?? [], cardSettings.retention).get(id) : undefined

  const leave = () => {
    mayLeave.current = true
    goBack('/pairs', { replace: true, state: { opened: pair, keepFocus: true } })
  }
  /** Phones go back to the list. Wide screens show it already. */
  const finish = (hasWord: boolean) => {
    if (!isWide) return leave()
    draft.goOn()
    draft.reset('saved')
    setFilling(!hasWord)
  }
  const save = async () => {
    if (await draft.save()) finish(true)
  }
  const clear = async () => {
    setClearing(false)
    if (await draft.run(() => clearPair(db, pair))) finish(false)
  }
  const goToNext = async () => {
    if (!next || draft.isBusy) return
    if (!draft.isBlank) {
      if (!(await draft.save())) return
      onSavedToNext(pair, next)
    }
    mayLeave.current = true
    // In the place of this one, so that back leads to the list.
    void navigate(`/pairs/${next}`, { replace: true, preventScrollReset: isWide, state: { keepFocus: true, isNext: true } })
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!next) void save()
      }}
      onKeyDown={ignoreHeldEnter}
      noValidate
      className="flex flex-col gap-4.5"
    >
      <PairFields
        draft={draft}
        enterKey={next ? 'go' : undefined}
        heading={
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
        }
      />
      {stored && !isFilling && (
        <button type="button" className="min-h-11 self-start text-sm font-semibold text-danger" onClick={() => setClearing(true)}>
          {t('pairs.clear')}
        </button>
      )}
      {/* Above the navigation on phones, where the thumb is. */}
      <div className="sticky bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] -mx-5 border-t border-surface-2 bg-bg px-5 py-3 lg:bottom-0 lg:mx-0 lg:border-0 lg:px-0">
        <SaveMessage message={draft.message} />
        {next && (
          <button
            type="submit"
            // The word field keeps the focus, and so the keyboard of a phone stays open.
            onMouseDown={(event) => event.preventDefault()}
            // Also for Enter in the word field, which presses the first button that submits.
            onClick={(event) => {
              event.preventDefault()
              guard(() => void goToNext())(event)
            }}
            className={`${primaryButton} mb-2 w-full`}
          >
            {t(draft.isBlank ? 'pairs.skip' : 'pairs.saveNext')}
          </button>
        )}
        <div className="flex gap-2.5">
          <button
            type="button"
            className={`${next ? smallButton : secondaryButton} flex-1`}
            onClick={() => {
              draft.reset()
              if (!isWide) leave()
            }}
          >
            {t('common.cancel')}
          </button>
          <button
            type={next ? 'button' : 'submit'}
            onClick={next ? () => void save() : undefined}
            className={next ? `${smallButton} flex-1` : `${primaryButton} flex-2`}
          >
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
      <DiscardQuestion isChanged={isChanged} mayLeave={mayLeave} text={t('pairs.unsavedText', { pair })} />
    </form>
  )
}

const smallButton = 'flex min-h-11 items-center justify-center rounded-button border border-border px-4 text-sm font-medium'
