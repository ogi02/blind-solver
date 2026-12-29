import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { db } from '../data/db.ts'
import { usePairs } from '../pairs/pairs.ts'
import type { CardSettings } from '../settings/schema.ts'
import { StorageNotice } from '../shell/Page.tsx'
import { useBackAction } from '../shell/useBackAction.ts'
import { CardEditor, type CardEditorHandle } from './CardEditor.tsx'
import { formatDays, formatInterval } from './format.ts'
import { countReview } from './counts.ts'
import { dayOf } from './days.ts'
import { createReview, GRADES, saveReview, sortReviews, undoReview, type Grade, type Review } from './logs.ts'
import { NotStarted } from './NotStarted.tsx'
import { pairsWith, type PairCard } from './pairCards.ts'
import { countNotStarted, getProgress, getQueue, getStats, isDoneForNow, isWeak, nextDay, previewGrades, readyCards } from './schedule.ts'
import { Answer, Finished, FlashCard, GradeButtons, Numbers, PairList, PairText, SessionFrame, ShowButton, WordText } from './Session.tsx'
import { useClock } from './useNow.ts'
import { isCardReview, useNoReviews } from './useNoReviews.ts'
import { usePairCards } from './usePairCards.ts'
import { ContinueButton, Countdown, DoneForNow } from './Waiting.tsx'

export function ReviewPage() {
  const data = usePairCards()
  if (!data) return <StorageNotice />
  return <ReviewSession {...data} />
}

type SessionProps = { cards: PairCard[]; reviews: Review[]; settings: CardSettings }

function ReviewSession({ cards, reviews, settings }: SessionProps) {
  const { t, i18n } = useTranslation()
  const { newPerDay, retention } = settings

  // What was graded here counts at once, before the database has told everybody about it.
  const [added, setAdded] = useState<Review[]>([])
  const [undone, setUndone] = useState<ReadonlySet<string>>(new Set())
  // Of a day before: the counter starts again when a finished session goes on the next day.
  const [earlier, setEarlier] = useState<ReadonlySet<string>>(new Set())
  const [canUndo, setCanUndo] = useState(false)
  const [hasFailed, setFailed] = useState(false)
  const all = useMemo(() => {
    const known = new Set(reviews.map(({ id }) => id))
    return sortReviews([...reviews, ...added.filter(({ id }) => !known.has(id))].filter(({ id }) => !undone.has(id)))
  }, [reviews, added, undone])

  /** `open` is a card that stays on the screen. */
  const look = (current: readonly Review[], now: number, open: string | null = null) => {
    const progress = getProgress(cards, current, retention)
    const queue = getQueue(cards, progress, now, newPerDay, open)
    return { progress, queue, next: readyCards(queue).at(0) }
  }
  // `isBack`: taken back. It stays, also when its word was changed and the new cards of today are used up.
  const [turn, setTurn] = useState<{ id: string | null; now: number; isBack?: boolean }>(() => {
    const now = Date.now()
    return { id: look(all, now).next?.id ?? null, now }
  })
  const [isRevealed, setRevealed] = useState(false)
  const hasNoReviews = useNoReviews() && !all.some(({ id }) => isCardReview(id))
  // Decided when the answer is shown, so that nothing moves below the finger later.
  const [explainsGrades, setExplainsGrades] = useState(false)
  const [clock, tick] = useClock(all)
  const { progress, queue, next } = look(all, clock, isRevealed || turn.isBack ? turn.id : null)
  const ready = new Set(readyCards(queue).map(({ id }) => id))
  // The card whose editor is open. It stays, also when a sync takes its word away.
  const [editing, setEditing] = useState<PairCard | null>(null)
  const editor = useRef<CardEditorHandle>(null)
  useBackAction(editing ? () => editor.current?.back() : undefined)
  const pairs = usePairs()
  const card = cards.find(({ id }) => id === turn.id) ?? editing

  // This card was graded or lost its word elsewhere. A card with a visible answer stays.
  if (turn.id !== null && (!card || (!isRevealed && !ready.has(card.id)))) {
    setTurn({ id: next?.id ?? null, now: clock })
    setRevealed(false)
  }

  const show = (id: string | null, now: number, isBack = false) => {
    tick()
    setTurn({ id, now, isBack })
    setRevealed(false)
  }
  const reveal = () => {
    setExplainsGrades(hasNoReviews)
    setRevealed(true)
  }
  const drop = (id: string) => {
    setUndone((ids) => new Set(ids).add(id))
    setAdded((list) => list.filter((review) => review.id !== id))
    setCanUndo(false)
  }
  const grade = (value: Grade) => {
    if (!card) return
    // Never before the last review, even if this device's clock is behind.
    const now = Date.now()
    const at = Math.max(now, (progress.get(card.id)?.outcomes.at(-1)?.at ?? 0) + 1)
    const review = createReview(card.id, card.answer, value, at)
    setAdded((list) => [...list, review])
    setCanUndo(true)
    setFailed(false)
    show(look(sortReviews([...all, review]), now).next?.id ?? null, now)
    saveReview(db, review).catch(() => {
      drop(review.id)
      setFailed(true)
      show(review.card, Date.now(), true)
    })
  }
  const last = canUndo ? added.at(-1) : undefined
  const undo = () => {
    if (!last) return
    drop(last.id)
    show(last.card, Date.now(), true)
    undoReview(db, last.id).catch(() => {
      // It still counts, so it must not be hidden either.
      setAdded((list) => sortReviews([...list, last]))
      setUndone((ids) => new Set([...ids].filter((id) => id !== last.id)))
      setFailed(true)
    })
  }

  const failure = hasFailed && (
    <p role="alert" className="text-sm text-danger">
      {t('pairs.failed')}
    </p>
  )

  // No words, or none any more. Not while the only one is edited: saving brings it back.
  if (!cards.length && !editing) return <Navigate to="/" replace />

  if (!card) {
    const undoButton = last && (
      <button type="button" onClick={undo} className="min-h-11 text-sm font-semibold text-accent-text">
        {t('review.undo')}
      </button>
    )
    const goOn = () => {
      const latest = added.at(-1)
      if (latest && dayOf(latest.at) < dayOf(clock)) setEarlier(new Set(added.map(({ id }) => id)))
      show(next?.id ?? null, clock)
    }
    const continueButton = <ContinueButton queue={queue} onContinue={goOn} />
    const countdown = { queue, progress, now: clock, onTick: tick } as const
    if (isDoneForNow(queue)) {
      return (
        <DoneForNow {...countdown}>
          {failure}
          <div className="mt-auto flex flex-col gap-2.5">
            {continueButton}
            <Link to="/drill" className={ready.size ? secondaryButton : primaryButton}>
              {t('review.drill')}
            </Link>
            <Link to="/" className={secondaryButton}>
              {t('review.home')}
            </Link>
            {undoButton}
          </div>
        </DoneForNow>
      )
    }
    const stats = getStats(progress, clock)
    const upcoming = nextDay(cards, progress, clock, newPerDay)
    const weakCards = cards.filter(({ id }) => isWeak(progress.get(id)))
    const weak = [...new Set(weakCards.map(({ pair }) => pair))]
    const drill = weakCards.some(({ asks }) => asks === 'word') ? '/drill?weak=1' : '/drill?weak=1&asks=pair'
    return (
      <Finished
        title={t('review.done')}
        text={
          ready.size ? (
            <Countdown {...countdown} />
          ) : (
            upcoming && t('review.next', { when: formatDays(i18n.language, upcoming.days), count: upcoming.count })
          )
        }
      >
        {failure}
        <Numbers
          items={[
            { name: t('review.stats.today'), value: String(stats.today) },
            {
              name: t('review.stats.remembered'),
              value: stats.remembered === null ? '–' : `${Math.round(100 * stats.remembered)}%`,
              isAccent: true,
            },
            { name: t('review.stats.learnedToday'), value: String(stats.learnedToday) },
          ]}
        />
        <NotStarted count={countNotStarted(cards, progress, queue)} perDay={newPerDay} className="-my-2 justify-center text-center text-sm" />
        {weak.length > 0 && <PairList title={t('review.weak')} pairs={weak} />}
        <div className="mt-auto flex flex-col gap-2.5">
          {continueButton}
          <Link to={weak.length ? drill : '/drill'} className={ready.size ? secondaryButton : primaryButton}>
            {t(weak.length ? 'review.drillWeak' : 'review.drill')}
          </Link>
          <Link to="/" className={secondaryButton}>
            {t('review.home')}
          </Link>
          {undoButton}
          <p className="text-center text-xs text-muted">{t('review.drillHint')}</p>
        </div>
      </Finished>
    )
  }

  const asksWord = card.asks === 'word'
  const own = progress.get(card.id)
  const intervals = previewGrades(own, Math.max(turn.now, own?.outcomes.at(-1)?.at ?? 0), retention)
  const hints = Object.fromEntries(
    GRADES.map((value) => [value, formatInterval(t, i18n.language, intervals[value])]),
  ) as Record<Grade, string>
  const key = `${card.id} ${turn.now}`
  return (
    <SessionFrame
      title={t(own ? 'review.title' : 'review.newCard')}
      closeTo="/"
      count={countReview(added.filter(({ id }) => !earlier.has(id)), queue, card)}
      onUndo={last && undo}
      tags={[t(asksWord ? 'review.pairToWord' : 'review.wordToPair')]}
    >
      {failure}
      <FlashCard
        key={key}
        isRevealed={isRevealed}
        onReveal={reveal}
        onSwipe={(direction) => grade(direction === 'left' ? 1 : 3)}
        onEdit={() => setEditing(card)}
        isCovered={editing !== null}
        prompt={asksWord ? <PairText>{card.pair}</PairText> : <WordText>{card.word}</WordText>}
        answer={
          isRevealed ? (
            <Answer {...(asksWord ? { word: card.word } : { pairs: pairsWith(cards, card.word) })} note={card.note} />
          ) : (
            <span className="text-[15px] text-muted">{t('review.tap')}</span>
          )
        }
      />
      {isRevealed ? (
        <>
          {explainsGrades && hasNoReviews && <p className="text-center text-[13px] leading-[19px] text-muted">{t('review.howWell')}</p>}
          <GradeButtons grades={GRADES} hints={hints} onGrade={grade} isCovered={editing !== null} />
        </>
      ) : (
        <ShowButton
          key={`show ${key}`}
          label={t(asksWord ? 'review.showWord' : 'review.showPair')}
          question={asksWord ? [...card.pair].join(' ') : card.word}
          onShow={reveal}
        />
      )}
      {editing && pairs && <CardEditor ref={editor} pair={editing.pair} pairs={pairs} onClose={() => setEditing(null)} />}
    </SessionFrame>
  )
}
