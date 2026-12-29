// The 24 letters, one per Speffz position, as in Settings → Letters and in the first setup.
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FACES, SPEFFZ } from '../cube'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { Dialog } from '../components/Dialog.tsx'
import { Toast } from '../components/Toast.tsx'
import { useIsTouch } from '../components/useIsWide.ts'
import { usePairs } from '../pairs/pairs.ts'
import { changedPositions, changeLetter, hiddenWords, resetLetter, type LetterChange } from '../settings/letters.ts'
import { useUserSettings } from '../settings/store.ts'

const ALPHABET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

type Notice = { message: string; undo: string }

type LetterGridProps = {
  /** Two columns of faces on wide screens. */
  wide?: boolean
  /** Where the letter pad sticks: above the bottom navigation, or at the bottom of the screen. */
  aboveNav?: boolean
}

export function LetterGrid({ wide, aboveNav }: LetterGridProps) {
  const { t } = useTranslation()
  const [{ letters }, set] = useUserSettings()
  const pairs = usePairs()
  const touch = useIsTouch()
  const [selected, setSelected] = useState<number | null>(null)
  const [also, setAlso] = useState<number | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [confirmReset, setConfirmReset] = useState(0)
  const changed = changedPositions(letters)
  const headingId = useId()
  const cells = useRef<(HTMLInputElement | null)[]>([])
  const padBox = useRef<HTMLDivElement>(null)
  const toastBox = useRef<HTMLDivElement>(null)
  const resets = useRef<HTMLUListElement>(null)
  const hint = useRef<HTMLParagraphElement>(null)
  // Focusing a cell again after Done must not open the pad again.
  const skipFocus = useRef(false)
  // A button that was pressed is gone: this row of the list, or the hint above the grid, gets the focus.
  const focusRow = useRef<number | null>(null)
  useEffect(() => {
    if (focusRow.current === null) return
    const buttons = resets.current?.querySelectorAll('button') ?? []
    ;(buttons[Math.min(focusRow.current, buttons.length - 1)] ?? hint.current)?.focus()
    focusRow.current = null
  }, [letters])
  // The letter that is being changed stays between the message at the top and the pad.
  useEffect(() => {
    if (selected === null || !padBox.current) return
    const cell = cells.current[selected]!.getBoundingClientRect()
    const start = notice ? toastBox.current!.firstElementChild!.getBoundingClientRect().bottom : 0
    // Room for the ring around the letter.
    const end = padBox.current.getBoundingClientRect().top - 8
    // In a low window there may be no room at all.
    if (end - start < cell.height || (cell.top >= start && cell.bottom <= end)) return
    window.scrollBy(0, cell.bottom - end)
  }, [selected, notice])
  const hiddenBy = (next: string) => hiddenWords(letters, next, pairs?.keys() ?? [])

  const apply = (change: LetterChange, done?: string) => {
    if (change.letters === letters) return
    const hidden = hiddenBy(change.letters)
    set((s) => ({ ...s, letters: change.letters }))
    setAlso(change.also)
    const parts = [
      done,
      change.also !== null && t('letters.also', { position: SPEFFZ[change.also], letter: change.letters[change.also] }),
      hidden > 0 && t('letters.hidden', { count: hidden }),
    ].filter((part): part is string => typeof part === 'string')
    setNotice(parts.length > 0 ? { message: parts.join(' '), undo: letters } : null)
  }

  const undo = () => {
    if (!notice) return
    set((s) => ({ ...s, letters: notice.undo }))
    setAlso(null)
    setNotice(null)
  }

  const resetAll = () => {
    setConfirmReset(0)
    apply({ letters: SPEFFZ, also: null }, t('letters.resetDone'))
    focusRow.current = 0
  }

  const cellClass = (index: number) => {
    const ring = index === also || (touch && index === selected) ? 'ring-2 ring-accent-strong' : ''
    const mark = letters[index] === SPEFFZ[index] ? 'border-border bg-bg' : 'border-accent-strong bg-surface-2'
    return `${ring} ${mark}`
  }

  return (
    <>
      <p ref={hint} tabIndex={-1} className="text-[13px] text-muted outline-none">
        {t('letters.facesHint')}
      </p>
      <div className={`grid grid-cols-1 gap-3 ${wide ? 'md:grid-cols-2' : ''}`}>
        {FACES.map((face, f) => (
          <fieldset key={face} className="rounded-card border border-border bg-surface px-3.5 pt-1 pb-3.5">
            <legend className="px-1 text-[13px] font-semibold text-muted">{t(`letters.faces.${face}`)}</legend>
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((spot) => {
                const index = f * 4 + spot
                const isChanged = letters[index] !== SPEFFZ[index]
                return (
                  <div key={spot} className="relative flex min-w-0">
                    <input
                      aria-label={t(isChanged ? 'letters.positionChanged' : 'letters.position', { letter: SPEFFZ[index] })}
                      ref={(element) => {
                        cells.current[index] = element
                      }}
                      value={letters[index]}
                      // Phones use the letter pad below instead of their own keyboard.
                      inputMode={touch ? 'none' : undefined}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      onFocus={(event) => {
                        event.target.select()
                        if (skipFocus.current) skipFocus.current = false
                        else setSelected(index)
                      }}
                      onClick={() => setSelected(index)}
                      onChange={(event) => {
                        // The newest character may come before or after the old one.
                        const typed = event.target.value.toUpperCase().replace(letters[index], '')
                        if (/^[A-Z]$/.test(typed)) apply(changeLetter(letters, index, typed))
                      }}
                      className={`h-12 w-full min-w-0 rounded-chip border text-center font-mono text-lg font-bold ${cellClass(index)}`}
                    />
                    {isChanged && (
                      // The Speffz letter, so a changed letter is not marked by colour alone.
                      <span aria-hidden="true" className="pointer-events-none absolute top-0.5 left-1.5 font-mono text-[11px] text-muted">
                        {SPEFFZ[index]}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </fieldset>
        ))}
      </div>

      {changed.length > 0 && (
        <section aria-labelledby={headingId} className="flex flex-col gap-2">
          <h2 id={headingId} className="text-[13px] font-semibold text-muted">
            {t('letters.changedTitle', { count: changed.length })}
          </h2>
          <ul ref={resets} className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
            {changed.map((index, row) => (
              <li key={index} className="flex min-h-13 items-center gap-3 px-4 py-1.5">
                <span className="flex-1 font-mono">
                  {t('letters.changedRow', { position: SPEFFZ[index], letter: letters[index] })}
                </span>
                <button
                  type="button"
                  aria-label={t('letters.resetOne', { position: SPEFFZ[index], letter: letters[index] })}
                  onClick={() => {
                    apply(resetLetter(letters, index))
                    focusRow.current = row
                  }}
                  className="min-h-11 rounded-chip px-3 text-sm font-semibold text-accent-text"
                >
                  {t('letters.reset')}
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={secondaryButton}
            onClick={() => {
              const hidden = hiddenBy(SPEFFZ)
              if (hidden > 0) setConfirmReset(hidden)
              else resetAll()
            }}
          >
            {t('letters.resetAll')}
          </button>
        </section>
      )}

      {touch && selected !== null && (
        <div
          ref={padBox}
          role="group"
          aria-label={t('letters.pad')}
          className={`sticky z-10 -mx-5 flex flex-col gap-2 border-t border-surface-2 bg-bg px-5 py-3 ${aboveNav ? 'bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] lg:bottom-0' : 'bottom-0'}`}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">{t('letters.position', { letter: SPEFFZ[selected] })}</span>
            <button type="button" className="min-h-11 rounded-chip px-3 font-semibold" onClick={() => {
                skipFocus.current = true
                cells.current[selected]?.focus()
                setSelected(null)
              }}
            >
              {t('letters.padDone')}
            </button>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {ALPHABET.map((letter) => {
              const usedAt = letters.indexOf(letter)
              const current = usedAt === selected
              return (
                <button
                  key={letter}
                  type="button"
                  aria-pressed={current}
                  aria-label={usedAt >= 0 ? t('letters.padUsed', { letter, position: SPEFFZ[usedAt] }) : letter}
                  onClick={() => apply(changeLetter(letters, selected, letter))}
                  className={`h-11 rounded-chip font-mono text-base font-bold ${
                    current ? 'bg-accent text-on-accent underline decoration-2 underline-offset-4 ring-2 ring-accent-strong ring-offset-2 ring-offset-bg' : usedAt >= 0 ? 'bg-surface-2 text-muted' : 'border border-border'
                  }`}
                >
                  {letter}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {confirmReset > 0 && (
        <Dialog title={t('letters.resetAllTitle')} onClose={() => setConfirmReset(0)}>
          <p>{t('letters.resetAllText', { count: confirmReset })}</p>
          <div className="flex gap-2.5">
            <button type="button" className={`${secondaryButton} flex-1`} onClick={() => setConfirmReset(0)}>
              {t('common.cancel')}
            </button>
            <button type="button" className={`${primaryButton} flex-1`} onClick={resetAll}>
              {t('letters.resetConfirm')}
            </button>
          </div>
        </Dialog>
      )}

      <div ref={toastBox} className="contents">
        <Toast
          message={notice?.message ?? null}
          actionLabel={t('letters.undo')}
          onAction={undo}
          dismissLabel={t('update.dismiss')}
          onDismiss={() => setNotice(null)}
          atTop={!aboveNav}
          belowHeader={aboveNav}
        />
      </div>
    </>
  )
}
