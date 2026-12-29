// What a review and a drill have in common: the frame, the card and its buttons.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../components/Icon.tsx'
import { useKeys } from '../components/keys.ts'
import { BackLink } from '../shell/Page.tsx'
import type { SessionCount } from './counts.ts'
import type { Grade } from './logs.ts'
import { useTapGuard } from './useTapGuard.ts'

type FrameProps = {
  title: string
  /** Where "End session" goes. */
  closeTo: string
  /** `back`: `closeTo` is the entry before this one in the history. `replace`: it takes the place of this one. */
  closeBy?: 'back' | 'replace'
  /** Instead of going to `closeTo`. */
  onClose?: () => void
  /** Without it there is no progress to show, as in the drill of the alg trainer, which has no end. */
  count?: SessionCount
  onUndo?: () => void
  tags: string[]
  children: ReactNode
}

const closeButton = 'flex size-11 items-center justify-center rounded-chip'
const share = (part: number, total: number) => ({ width: `${(100 * part) / Math.max(1, total)}%` })

/** The whole screen, without the navigation. */
export function SessionFrame({ title, closeTo, closeBy, onClose, count, onUndo, tags, children }: FrameProps) {
  const { t } = useTranslation()
  return (
    <div className="mx-auto flex min-h-dvh max-w-[640px] flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <title>{`${title} · Blind Learner`}</title>
      <header className="flex items-center justify-between px-3 pt-3 pb-1">
        {onClose ? (
          <button type="button" aria-label={t('review.close')} onClick={onClose} className={closeButton}>
            <Icon name="close" />
          </button>
        ) : (
          <BackLink to={closeTo} inHistory={closeBy === 'back'} replace={closeBy === 'replace'} label={t('review.close')} className={closeButton}>
            <Icon name="close" />
          </BackLink>
        )}
        {count && (
          <p className="text-sm text-muted">
            {t('review.count', { done: count.done, total: count.total })}
            {count.again > 0 && <span className="sr-only">{`, ${t('review.again', { count: count.again })}`}</span>}
          </p>
        )}
        {onUndo ? (
          <button
            type="button"
            aria-label={t('review.undo')}
            onClick={onUndo}
            className="flex size-11 items-center justify-center rounded-chip text-muted"
          >
            <Icon name="undo" />
          </button>
        ) : (
          <span className="size-11" />
        )}
      </header>
      {count && (
        <div aria-hidden="true" data-testid="bar" className="mx-5 mt-1 flex h-1 overflow-hidden rounded-full bg-surface-2">
          <div className="bg-accent-strong" style={share(count.done, count.total)} />
          <div className="bg-accent-strong/40" style={share(count.again, count.total)} />
        </div>
      )}
      <main className="flex flex-1 flex-col gap-4 px-5 pt-3 pb-7">
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <h1 className="rounded-full bg-surface-2 px-3 py-1.5">{title}</h1>
          {tags.map((tag) => (
            <span key={tag} className="rounded-full border border-border px-3 py-1.5 text-muted">
              {tag}
            </span>
          ))}
        </div>
        {children}
      </main>
    </div>
  )
}

/** How far a finger has to move. */
const SWIPE = 90

type FlashCardProps = {
  prompt: ReactNode
  answer: ReactNode
  isRevealed: boolean
  /** A tap anywhere on the card. */
  onReveal?: () => void
  onSwipe?: (direction: 'left' | 'right') => void
  /** Shows "Edit" below the answer. */
  onEdit?: () => void
  /** Something is open over the session. Afterwards the focus is on the answer again, as when it appeared. */
  isCovered?: boolean
}

/** Give it a `key` per turn, so that it starts in the middle again. */
export function FlashCard({ prompt, answer, isRevealed, onReveal, onSwipe, onEdit, isCovered = false }: FlashCardProps) {
  const [offset, setOffset] = useState(0)
  const start = useRef<number | null>(null)
  const result = useRef<HTMLDivElement>(null)
  const guard = useTapGuard()
  const canSwipe = isRevealed && onSwipe !== undefined

  // The button that showed the answer is gone. Screen readers read the answer from here.
  useEffect(() => {
    if (isRevealed && !isCovered) result.current?.focus({ preventScroll: true })
  }, [isRevealed, isCovered])

  const end = (isSwipe: boolean) => {
    if (start.current === null) return
    start.current = null
    setOffset(0)
    if (isSwipe && Math.abs(offset) >= SWIPE) onSwipe?.(offset < 0 ? 'left' : 'right')
  }
  const border = !canSwipe || Math.abs(offset) < SWIPE ? 'border-border' : offset < 0 ? 'border-again' : 'border-good'
  return (
    // The button below does the same for the keyboard and screen readers.
    <div
      data-testid="card"
      onClick={isRevealed || !onReveal ? undefined : guard(onReveal)}
      onPointerDown={(event) => {
        if (!canSwipe || !event.isPrimary || event.pointerType === 'mouse') return
        start.current = event.clientX
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        if (start.current !== null) setOffset(event.clientX - start.current)
      }}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      style={{ transform: offset ? `translateX(${offset}px) rotate(${offset / 40}deg)` : undefined }}
      className={`flex min-h-56 flex-1 flex-col items-center justify-center gap-5 rounded-hero border-2 bg-surface p-6 text-center [@media(max-height:680px)]:py-3 wrap-anywhere ${border} ${canSwipe ? 'touch-pan-y select-none' : ''} ${onReveal && !isRevealed ? 'cursor-pointer' : ''}`}
    >
      {prompt}
      <div ref={result} tabIndex={-1} className="flex flex-col items-center gap-3 outline-none">
        {answer}
      </div>
      {isRevealed && onEdit && <EditButton onEdit={onEdit} isCovered={isCovered} />}
    </div>
  )
}

function EditButton({ onEdit, isCovered }: { onEdit: () => void; isCovered: boolean }) {
  const { t } = useTranslation()
  const guard = useTapGuard(isCovered)
  return (
    <button
      type="button"
      // A finger here does not swipe the card, which would take the tap.
      onPointerDown={(event) => event.stopPropagation()}
      onClick={guard(onEdit)}
      className="-my-2 min-h-11 min-w-11 px-3 text-sm font-semibold text-accent-text"
    >
      {t('review.edit')}
    </button>
  )
}

export const PairText = ({ children }: { children: string }) => (
  // The letter spacing also comes after the last letter.
  <span className="-mr-3 font-mono text-[88px] leading-none font-bold tracking-[12px]">{children}</span>
)
export const WordText = ({ children }: { children: string }) => (
  <span lang="en" className="text-5xl leading-14 font-semibold">
    {children}
  </span>
)

type AnswerProps = { word?: string; pairs?: string[]; note: string }

export function Answer({ word, pairs, note }: AnswerProps) {
  return (
    <>
      {word !== undefined ? (
        <span lang="en" className="text-[34px] leading-10 font-semibold text-accent-text">
          {word}
        </span>
      ) : (
        <span className="font-mono text-[34px] leading-10 font-bold text-accent-text">{pairs?.join(', ')}</span>
      )}
      {note && <span className="text-[15px] whitespace-pre-line text-muted">{note}</span>}
    </>
  )
}

export const bigButton =
  'flex min-h-16 w-full items-center justify-center rounded-button bg-surface-2 px-4 text-base font-semibold'

/** Names the keys, for people with a mouse and so with a keyboard. */
export const KeysLine = ({ children }: { children: string }) => (
  <p className="hidden text-center text-[13px] leading-[19px] text-muted pointer-fine:block">{children}</p>
)

/** Focused for every new card, so that the keyboard works at once and screen readers read the question. */
export function ShowButton({ label, question, onShow }: { label: string; question: string; onShow: () => void }) {
  const { t } = useTranslation()
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  const guard = useTapGuard()
  useKeys({ main: onShow })
  useEffect(() => button.current?.focus({ preventScroll: true }), [])
  return (
    <>
      <KeysLine>{t('review.showKeys')}</KeysLine>
      <button ref={button} type="button" aria-describedby={id} onClick={guard(onShow)} className={bigButton}>
        {label}
      </button>
      <span id={id} hidden>
        {question}
      </span>
    </>
  )
}

const GRADE_STYLES: Record<Grade, { name: 'again' | 'hard' | 'good' | 'easy'; colour: string }> = {
  1: { name: 'again', colour: 'bg-again' },
  2: { name: 'hard', colour: 'bg-hard' },
  3: { name: 'good', colour: 'bg-good' },
  4: { name: 'easy', colour: 'bg-easy' },
}

type GradeButtonsProps = { grades: readonly Grade[]; hints?: Record<Grade, string>; onGrade: (grade: Grade) => void; isCovered: boolean }

const GOOD: Grade = 3

/** `isCovered`: something is open over them. A second tap on that must not reach them. The keys 1 to 4 do the same as the buttons, and Space or Enter is Good. */
export function GradeButtons({ grades, hints, onGrade, isCovered }: GradeButtonsProps) {
  const { t } = useTranslation()
  const guard = useTapGuard(isCovered)
  useKeys({ main: () => onGrade(GOOD), grade: { grades, onGrade } })
  return (
    <>
      <KeysLine>{t('review.gradeKeys', { grades: grades.length > 2 ? `${grades[0]}–${grades.at(-1)}` : grades.join(', ') })}</KeysLine>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {grades.map((grade) => (
          <button
            key={grade}
            type="button"
            onClick={guard(() => onGrade(grade))}
            className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 rounded-button text-on-grade ${GRADE_STYLES[grade].colour}`}
          >
            <span className="text-[15px] font-semibold">{t(`review.grades.${GRADE_STYLES[grade].name}`)}</span>
            {hints && <span className="text-xs">{hints[grade]}</span>}
          </button>
        ))}
      </div>
    </>
  )
}

/** The end of a session. */
export function Finished({ title, text, children }: { title: string; text?: ReactNode; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  return (
    <main className="mx-auto flex min-h-dvh max-w-[640px] flex-col gap-5 px-5 pt-[calc(64px+env(safe-area-inset-top))] pb-[calc(28px+env(safe-area-inset-bottom))]">
      <title>{`${title} · Blind Learner`}</title>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-18 items-center justify-center rounded-full bg-accent text-on-accent">
          <Icon name="check" size={36} />
        </span>
        <h1 ref={heading} tabIndex={-1} className="mt-2 text-[28px] leading-9 font-bold outline-none">
          {title}
        </h1>
        {text && <p className="text-[15px] leading-[22px] text-muted">{text}</p>}
      </div>
      {children}
    </main>
  )
}

export function Numbers({ items }: { items: { name: string; value: string; isAccent?: boolean }[] }) {
  return (
    <dl className="grid auto-cols-fr grid-flow-col gap-2">
      {items.map(({ name, value, isAccent }) => (
        <div key={name} className="flex flex-col-reverse justify-end rounded-card border border-border bg-surface p-3.5 text-center">
          <dt className="text-xs text-muted">{name}</dt>
          <dd className={`text-[26px] leading-8 font-bold ${isAccent ? 'text-accent-text' : ''}`}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

const LISTED = 24

export function PairList({ title, pairs }: { title: string; pairs: string[] }) {
  return (
    <section className="rounded-card border border-border bg-surface px-4 py-3.5">
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <ul className="flex flex-wrap gap-1.5 font-mono text-sm">
        {pairs.slice(0, LISTED).map((pair) => (
          <li key={pair} className="rounded-lg bg-surface-2 px-2.5 py-1.5">
            {pair}
          </li>
        ))}
        {pairs.length > LISTED && <li className="px-1 py-1.5 text-muted">+{pairs.length - LISTED}</li>}
      </ul>
    </section>
  )
}
