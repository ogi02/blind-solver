import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { db } from '../data/db.ts'
import type { CardSettings } from '../settings/schema.ts'
import { StorageNotice } from '../shell/Page.tsx'
import { formatDays, formatInterval } from './format.ts'
import { createReview, GRADES, saveReview, sortReviews, undoReview, type Grade, type Review } from './logs.ts'
import { pairsWith, type PairCard } from './pairCards.ts'
import { getProgress, getQueue, getStats, isWeak, nextCard, nextDay, previewGrades } from './schedule.ts'
import { Answer, Finished, FlashCard, GradeButtons, Numbers, PairList, PairText, SessionFrame, ShowButton, WordText } from './Session.tsx'
import { useNow } from './useNow.ts'
import { usePairCards } from './usePairCards.ts'

export function ReviewPage() {
  const data = usePairCards()
  if (!data) return <StorageNotice />
  if (!data.cards.length) return <Navigate to="/" replace />
  return <ReviewSession {...data} />
}

type SessionProps = { cards: PairCard[]; reviews: Review[]; settings: CardSettings }

function ReviewSession({ cards, reviews, settings }: SessionProps) {
  const { t, i18n } = useTranslation()
  const { newPerDay, retention } = settings

  // What was graded here counts at once, before the database has told everybody about it.
  const [added, setAdded] = useState<Review[]>([])
  const [undone, setUndone] = useState<ReadonlySet<string>>(new Set())
  const [canUndo, setCanUndo] = useState(false)
  const [hasFailed, setFailed] = useState(false)
  const all = useMemo(() => {
    const known = new Set(reviews.map(({ id }) => id))
    return sortReviews([...reviews, ...added.filter(({ id }) => !known.has(id))].filter(({ id }) => !undone.has(id)))
  }, [reviews, added, undone])

  const look = (current: readonly Review[], now: number) => {
    const progress = getProgress(cards, current, retention)
    const queue = getQueue(cards, progress, now, newPerDay)
    return { progress, queue, next: nextCard(queue, progress, now) }
  }
  const [turn, setTurn] = useState(() => {
    const now = Date.now()
    return { id: look(all, now).next?.id ?? null, now }
  })
  const [isRevealed, setRevealed] = useState(false)
  const { progress, queue } = look(all, turn.now)
  const waiting = new Set([...queue.learning, ...queue.due, ...queue.fresh].map(({ id }) => id))
  const card = cards.find(({ id }) => id === turn.id) ?? null

  // Two reasons to look again: the session is over, and time or a sync has brought new cards;
  // or this card was graded or lost its word elsewhere. A card with a visible answer stays.
  const clock = Math.max(useNow(), turn.now)
  const isGone = turn.id !== null && (!card || (!isRevealed && !waiting.has(card.id)))
  if (turn.id === null || isGone) {
    const id = look(all, clock).next?.id ?? null
    if (id !== turn.id) {
      setTurn({ id, now: clock })
      setRevealed(false)
    }
  }

  const show = (id: string | null, now: number) => {
    setTurn({ id, now })
    setRevealed(false)
  }
  const drop = (id: string) => {
    setUndone((ids) => new Set(ids).add(id))
    setAdded((list) => list.filter((review) => review.id !== id))
    setCanUndo(false)
  }
  const grade = (value: Grade) => {
    if (!card) return
    // Never before the last review, even if this device's clock is behind.
    const at = Math.max(Date.now(), (progress.get(card.id)?.outcomes.at(-1)?.at ?? 0) + 1)
    const review = createReview(card.id, card.answer, value, at)
    setAdded((list) => [...list, review])
    setCanUndo(true)
    setFailed(false)
    show(look(sortReviews([...all, review]), at).next?.id ?? null, at)
    saveReview(db, review).catch(() => {
      drop(review.id)
      setFailed(true)
      show(review.card, Date.now())
    })
  }
  const last = canUndo ? added.at(-1) : undefined
  const undo = () => {
    if (!last) return
    drop(last.id)
    show(last.card, Date.now())
    undoReview(db, last.id).catch(() => {
      // It still counts, so it must not be hidden either.
      setUndone((ids) => new Set([...ids].filter((id) => id !== last.id)))
      setFailed(true)
    })
  }

  const failure = hasFailed && (
    <p role="alert" className="text-sm text-danger">
      {t('pairs.failed')}
    </p>
  )

  if (!card) {
    const stats = getStats(progress, clock)
    const upcoming = nextDay(cards, progress, clock, newPerDay)
    const weakCards = cards.filter(({ id }) => isWeak(progress.get(id)))
    const weak = [...new Set(weakCards.map(({ pair }) => pair))]
    const drill = weakCards.some(({ asks }) => asks === 'word') ? '/drill?weak=1' : '/drill?weak=1&asks=pair'
    return (
      <Finished
        title={t('review.done')}
        text={upcoming ? t('review.next', { when: formatDays(i18n.language, upcoming.days), count: upcoming.count }) : undefined}
      >
        {failure}
        <Numbers
          items={[
            { name: t('review.stats.today'), value: String(stats.today) },
            {
              name: t('review.stats.retention'),
              value: stats.retention === null ? '–' : `${Math.round(100 * stats.retention)}%`,
              isAccent: true,
            },
            { name: t('review.stats.learnedToday'), value: String(stats.learnedToday) },
          ]}
        />
        {weak.length > 0 && <PairList title={t('review.weak')} pairs={weak} />}
        <div className="mt-auto flex flex-col gap-2.5">
          <Link to={weak.length ? drill : '/drill'} className={primaryButton}>
            {t(weak.length ? 'review.drillWeak' : 'review.drill')}
          </Link>
          <Link to="/" className={secondaryButton}>
            {t('review.home')}
          </Link>
          {last && (
            <button type="button" onClick={undo} className="min-h-11 text-sm font-semibold text-accent-text">
              {t('review.undo')}
            </button>
          )}
          <p className="text-center text-xs text-muted">{t('review.drillHint')}</p>
        </div>
      </Finished>
    )
  }

  const done = new Set(added.map((review) => review.card).filter((id) => !waiting.has(id))).size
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
      done={done}
      total={done + waiting.size}
      onUndo={last && undo}
      tags={[t(asksWord ? 'review.pairToWord' : 'review.wordToPair')]}
    >
      {failure}
      <FlashCard
        key={key}
        isRevealed={isRevealed}
        onReveal={() => setRevealed(true)}
        onSwipe={(direction) => grade(direction === 'left' ? 1 : 3)}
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
        <GradeButtons grades={GRADES} hints={hints} onGrade={grade} />
      ) : (
        <ShowButton
          key={`show ${key}`}
          label={t(asksWord ? 'review.showWord' : 'review.showPair')}
          question={asksWord ? [...card.pair].join(' ') : card.word}
          onShow={() => setRevealed(true)}
        />
      )}
    </SessionFrame>
  )
}
