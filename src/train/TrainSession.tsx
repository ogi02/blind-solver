// A session of the alg trainer: spaced repetition with the deck's own schedule, or a drill that only adds to the stats.
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { stickerName } from '../cube'
import { db } from '../data/db.ts'
import { Alg } from '../learn/Blocks.tsx'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { formatDays, formatInterval } from '../review/format.ts'
import { createReview, GRADES, saveReview, sortReviews, undoReview, type Grade, type Review } from '../review/logs.ts'
import { getProgress, getStats, isDoneForNow, nextDay, previewGrades, readyCards } from '../review/schedule.ts'
import { Finished, FlashCard, GradeButtons, Numbers, PairList, PairText, SessionFrame, ShowButton } from '../review/Session.tsx'
import { useClock } from '../review/useNow.ts'
import { ContinueButton, Countdown, DoneForNow } from '../review/Waiting.tsx'
import { setupScramble } from '../scramble/scrambler.ts'
import { useUserSettings } from '../settings/store.ts'
import { StorageNotice } from '../shell/Page.tsx'
import {
  caseStats,
  caseToken,
  chosenQueue,
  drillCardId,
  filterCases,
  inverseSetup,
  isWeakCase,
  sameMoves,
  setupRequest,
  type DeckPart,
  type TrainCase,
  type TrainFilter,
} from './deck.ts'
import { useCaseName } from './names.ts'
import { deckPath, useChoice, useDeck, useDeckName, writeChoice, type DeckData } from './useDeck.ts'

export function TrainSessionPage({ part }: { part: DeckPart }) {
  // Another choice, such as drilling the weak cases at the end, is another session.
  const [params] = useSearchParams()
  return <TrainSession key={params.toString()} part={part} />
}

function TrainSession({ part }: { part: DeckPart }) {
  const { type = '', method = '' } = useParams()
  const data = useDeck(type, method, part)
  const { mode, filter: asked } = useChoice()
  // Taken once: the session keeps its cases while they are graded.
  const [filter] = useState(asked)
  if (data === null) return <NotFoundPage />
  if (!data) return <StorageNotice />
  return mode === 'drill' ? <DrillSession data={data} filter={filter} /> : <SrsSession data={data} filter={filter} />
}

/** The cases of the filter; a list that no longer exists chooses nothing. */
function choose(data: DeckData, filter: TrainFilter, reviews: readonly Review[]) {
  const list = data.lists.find(({ id }) => id === filter.list)
  return filterCases(data.cases, filter, caseStats(data.cases, reviews), list && new Set(list.cases))
}

function useAdded(reviews: readonly Review[]) {
  // What was graded here counts at once, before the database has told everybody about it.
  const [added, setAdded] = useState<Review[]>([])
  const [undone, setUndone] = useState<ReadonlySet<string>>(new Set())
  const all = useMemo(() => {
    const known = new Set(reviews.map(({ id }) => id))
    return sortReviews([...reviews, ...added.filter(({ id }) => !known.has(id))].filter(({ id }) => !undone.has(id)))
  }, [reviews, added, undone])
  const drop = (id: string) => {
    setUndone((ids) => new Set(ids).add(id))
    setAdded((list) => list.filter((review) => review.id !== id))
  }
  const keep = (id: string) => setUndone((ids) => new Set([...ids].filter((other) => other !== id)))
  return { all, added, add: (review: Review) => setAdded((list) => [...list, review]), drop, keep }
}

function SrsSession({ data, filter }: { data: DeckData; filter: TrainFilter }) {
  const { t, i18n } = useTranslation()
  const name = useDeckName()
  const caseName = useCaseName()
  const { deck, cases, cards: settings } = data
  const { newPerDay, retention } = settings
  const { all, added, add, drop, keep } = useAdded(data.reviews)
  const [canUndo, setCanUndo] = useState(false)
  const [hasFailed, setFailed] = useState(false)
  // The cases of the start, so that grading a weak case does not take it out of the session.
  const [chosenIds] = useState(() => new Set(choose(data, filter, data.reviews).map(({ id }) => id)))
  const chosen = cases.filter(({ id }) => chosenIds.has(id))
  const back = deckPath(deck)

  const look = (current: readonly Review[], now: number) => {
    const progress = getProgress(cases, current, retention, sameMoves)
    const queue = chosenQueue(cases, chosen, progress, now, newPerDay)
    return { progress, queue, next: readyCards(queue).at(0) }
  }
  const [turn, setTurn] = useState(() => {
    const now = Date.now()
    return { id: look(all, now).next?.id ?? null, now }
  })
  const [isRevealed, setRevealed] = useState(false)
  const [clock, tick] = useClock(all)
  const { progress, queue, next } = look(all, clock)
  const ready = new Set(readyCards(queue).map(({ id }) => id))
  const card = cases.find(({ id }) => id === turn.id) ?? null

  // As in the review of letter pairs: this case was graded elsewhere.
  if (turn.id !== null && (!card || (!isRevealed && !ready.has(card.id)))) {
    setTurn({ id: next?.id ?? null, now: clock })
    setRevealed(false)
  }
  const show = (id: string | null, now: number) => {
    tick()
    setTurn({ id, now })
    setRevealed(false)
  }
  const grade = (value: Grade) => {
    if (!card) return
    const now = Date.now()
    const at = Math.max(now, (progress.get(card.id)?.outcomes.at(-1)?.at ?? 0) + 1)
    const review = createReview(card.id, card.answer, value, at)
    add(review)
    setCanUndo(true)
    setFailed(false)
    show(look(sortReviews([...all, review]), now).next?.id ?? null, now)
    saveReview(db, review).catch(() => {
      drop(review.id)
      setCanUndo(false)
      setFailed(true)
      show(review.card, Date.now())
    })
  }
  const last = canUndo ? added.at(-1) : undefined
  const undo = () => {
    if (!last) return
    drop(last.id)
    setCanUndo(false)
    show(last.card, Date.now())
    undoReview(db, last.id).catch(() => {
      keep(last.id)
      setFailed(true)
    })
  }
  const failure = hasFailed && (
    <p role="alert" className="text-sm text-danger">
      {t('pairs.failed')}
    </p>
  )

  if (!card) {
    const undoButton = last && (
      <button type="button" onClick={undo} className="min-h-11 text-sm font-semibold text-accent-text">
        {t('review.undo')}
      </button>
    )
    const continueButton = <ContinueButton what="case" queue={queue} onContinue={() => show(next?.id ?? null, clock)} />
    const countdown = { what: 'case', queue, progress, now: clock, onTick: tick } as const
    if (isDoneForNow(queue)) {
      // Weak cases that were just graded Good are not weak any more, and there has to be something to drill.
      const weakOnly = filter.weak && choose(data, filter, all).length > 0
      return (
        <DoneForNow {...countdown}>
          {failure}
          <div className="mt-auto flex flex-col gap-2.5">
            {continueButton}
            <Link
              to={`${back}/session?${writeChoice({ mode: 'drill', filter: { ...filter, weak: weakOnly } })}`}
              className={ready.size ? secondaryButton : primaryButton}
            >
              {t('review.drill')}
            </Link>
            <Link to={back} className={secondaryButton}>
              {t('train.backToSet')}
            </Link>
            {undoButton}
          </div>
        </DoneForNow>
      )
    }
    const stats = getStats(new Map([...progress].filter(([id]) => chosenIds.has(id))), clock)
    const upcoming = nextDay(chosen, progress, clock, newPerDay)
    const weak = chosen.filter((item) => isWeakCase(caseStats([item], all).get(item.id)))
    return (
      <Finished
        title={t(chosen.length ? 'review.done' : 'train.none')}
        text={
          ready.size ? (
            <Countdown {...countdown} />
          ) : (
            upcoming && t('train.next', { when: formatDays(i18n.language, upcoming.days), count: upcoming.count })
          )
        }
      >
        {failure}
        <Numbers
          items={[
            { name: t('review.stats.today'), value: String(stats.today) },
            { name: t('review.stats.retention'), value: stats.retention === null ? '–' : `${Math.round(100 * stats.retention)}%`, isAccent: true },
            { name: t('review.stats.learnedToday'), value: String(stats.learnedToday) },
          ]}
        />
        {weak.length > 0 && <PairList title={t('train.weakCases')} pairs={weak.map((item) => caseName(item, deck, false))} />}
        <div className="mt-auto flex flex-col gap-2.5">
          {continueButton}
          {weak.length > 0 && (
            <Link
              to={`${back}/session?${writeChoice({ mode: 'drill', filter: { ...filter, weak: true } })}`}
              className={ready.size ? secondaryButton : primaryButton}
            >
              {t('train.drillWeak')}
            </Link>
          )}
          <Link to={back} className={weak.length || ready.size ? secondaryButton : primaryButton}>
            {t('train.backToSet')}
          </Link>
          {undoButton}
        </div>
      </Finished>
    )
  }

  const left = new Set([...ready, ...queue.waiting.map(({ id }) => id)])
  const done = new Set(added.map((review) => review.card).filter((id) => !left.has(id))).size
  const own = progress.get(card.id)
  const intervals = previewGrades(own, Math.max(turn.now, own?.outcomes.at(-1)?.at ?? 0), retention)
  const hints = Object.fromEntries(GRADES.map((value) => [value, formatInterval(t, i18n.language, intervals[value])])) as Record<Grade, string>
  return (
    <SessionFrame
      title={name(deck)}
      closeTo={back}
      done={done}
      total={done + left.size}
      onUndo={last && undo}
      tags={[t(own ? 'train.srs' : 'review.newCard')]}
    >
      {failure}
      <CaseTurn
        key={`${card.id} ${turn.now}`}
        data={data}
        item={card}
        reviews={all}
        isRevealed={isRevealed}
        onReveal={() => setRevealed(true)}
        onGrade={grade}
        hints={hints}
      />
    </SessionFrame>
  )
}

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

type Round = { queue: TrainCase[]; total: number; missed: TrainCase[]; turn: number; review: Review | null; before: Round | null }
const startRound = (cases: readonly TrainCase[]): Round => ({ queue: shuffle(cases), total: cases.length, missed: [], turn: 0, review: null, before: null })

/** Random order; Again puts the case back at the end. Only the stats change. */
function DrillSession({ data, filter }: { data: DeckData; filter: TrainFilter }) {
  const { t } = useTranslation()
  const name = useDeckName()
  const caseName = useCaseName()
  const [{ letters }] = useUserSettings()
  const { deck } = data
  const { all, add, drop, keep } = useAdded(data.reviews)
  const [round, setRound] = useState(() => startRound(choose(data, filter, data.reviews)))
  const [isRevealed, setRevealed] = useState(false)
  const [hasFailed, setFailed] = useState(false)
  const { queue, total, missed } = round
  const card = queue.at(0)
  const back = `${deckPath(deck)}?${writeChoice({ mode: 'drill', filter })}`

  const grade = (value: Grade) => {
    if (!card) return
    const review = createReview(drillCardId(card.id), card.answer, value, Date.now())
    add(review)
    setFailed(false)
    setRevealed(false)
    setRound((current) => {
      const [first, ...rest] = current.queue
      const isRight = value > 1
      return {
        ...current,
        turn: current.turn + 1,
        queue: isRight ? rest : [...rest, first],
        missed: isRight || current.missed.includes(first) ? current.missed : [...current.missed, first],
        review,
        before: current,
      }
    })
    saveReview(db, review).catch(() => {
      drop(review.id)
      setFailed(true)
    })
  }
  const undo = () => {
    const { review, before } = round
    if (!review || !before) return
    drop(review.id)
    setRevealed(false)
    setRound({ ...before, turn: round.turn + 1 })
    undoReview(db, review.id).catch(() => {
      keep(review.id)
      setFailed(true)
    })
  }
  const failure = hasFailed && (
    <p role="alert" className="text-sm text-danger">
      {t('pairs.failed')}
    </p>
  )

  if (!card) {
    const missedList = `${deckPath(deck)}/lists/new?${new URLSearchParams({ mode: 'drill', cases: missed.map((item) => caseToken(item, letters)).join(' ') })}`
    return (
      <Finished title={t(total ? 'drill.finished' : 'train.none')}>
        {failure}
        {total > 0 && (
          <Numbers
            items={[
              { name: t('train.practised'), value: String(total) },
              { name: t('drill.firstTime'), value: `${Math.round((100 * (total - missed.length)) / total)}%`, isAccent: true },
            ]}
          />
        )}
        {missed.length > 0 && <PairList title={t('drill.missed')} pairs={missed.map((item) => caseName(item, deck, false))} />}
        <div className="mt-auto flex flex-col gap-2.5">
          {missed.length > 0 && (
            <button type="button" className={primaryButton} onClick={() => setRound(startRound(missed))}>
              {t('train.missedAgain')}
            </button>
          )}
          {missed.length > 0 && (
            <Link to={missedList} className={secondaryButton}>
              {t('train.missedList')}
            </Link>
          )}
          <Link to={back} className={missed.length ? secondaryButton : primaryButton}>
            {t('train.backToSet')}
          </Link>
          {round.review && (
            <button type="button" onClick={undo} className="min-h-11 text-sm font-semibold text-accent-text">
              {t('review.undo')}
            </button>
          )}
        </div>
      </Finished>
    )
  }

  return (
    <SessionFrame
      title={name(deck)}
      closeTo={back}
      done={total - queue.length}
      total={total}
      onUndo={round.review ? undo : undefined}
      tags={[t('train.drill')]}
    >
      {failure}
      <CaseTurn
        key={round.turn}
        data={data}
        item={card}
        reviews={all}
        isRevealed={isRevealed}
        onReveal={() => setRevealed(true)}
        onGrade={grade}
      />
    </SessionFrame>
  )
}

type TurnProps = {
  data: DeckData
  item: TrainCase
  reviews: readonly Review[]
  isRevealed: boolean
  onReveal: () => void
  onGrade: (grade: Grade) => void
  hints?: Record<Grade, string>
}

/** One case: its letters, the setup scramble, and after a tap its alg and the grades. */
function CaseTurn({ data, item, reviews, isRevealed, onReveal, onGrade, hints }: TurnProps) {
  const { t } = useTranslation()
  const caseName = useCaseName()
  const [{ showPositions }] = useUserSettings()
  const { deck } = data
  const { set } = deck
  const stats = caseStats([item], reviews).get(item.id)!
  const kind = {
    target: null,
    second: t('train.second'),
    pair: null,
    flip: t(set.type === 'edge' ? 'train.flip' : 'train.twist'),
    parity: null,
  }[item.kind]
  const statsText = stats.seen ? t('train.seen', { count: stats.seen, percent: Math.round((100 * stats.passed) / stats.seen) }) : t('train.notSeen')
  const question = `${caseName(item, deck, true)}${kind ? `, ${kind}` : ''}`
  const inverse = set.size !== 3 && inverseSetup(set, item.moves)
  return (
    <>
      <FlashCard
        isRevealed={isRevealed}
        onReveal={onReveal}
        onSwipe={(direction) => onGrade(direction === 'left' ? 1 : 3)}
        prompt={
          <div className="flex flex-col items-center gap-2">
            {kind && <span className="text-sm font-semibold text-muted">{kind}</span>}
            {item.kind === 'parity' ? (
              <span className={`${set.closingTarget ? 'text-2xl' : 'text-5xl leading-14'} text-center font-semibold`}>{caseName(item, deck, false)}</span>
            ) : (
              <PairText>{caseName(item, deck, false)}</PairText>
            )}
            {showPositions && item.kind !== 'parity' && (
              <span className="font-mono text-sm text-muted">{[...item.letters].map((letter) => stickerName(set.size, set.type, letter)).join(' → ')}</span>
            )}
            <span className="text-xs text-muted">{statsText}</span>
          </div>
        }
        answer={
          isRevealed ? (
            <AlgAnswer item={item} data={data} inverse={inverse || null} />
          ) : (
            <span className="text-[15px] text-muted">{t('train.tap')}</span>
          )
        }
      />
      {set.size === 3 && <SetupScramble item={item} data={data} />}
      {isRevealed ? (
        <GradeButtons grades={GRADES} hints={hints} onGrade={onGrade} />
      ) : (
        <ShowButton label={t('train.show')} question={question} onShow={onReveal} />
      )}
    </>
  )
}

function AlgAnswer({ item, data, inverse }: { item: TrainCase; data: DeckData; inverse: string | null }) {
  const { t } = useTranslation()
  const { set } = data.deck
  const swap = set.swap
  const text = item.isBackwards ? item.answer : item.alg.text
  return (
    <>
      <span className="text-[26px] leading-9 font-bold text-accent-text">
        {text ? <Alg size={set.size}>{text}</Alg> : t(swap?.isInterchange ? 'learn.noInsert' : 'learn.noSetup')}
      </span>
      {item.isBackwards && <span className="text-[13px] text-muted">{t('train.backwards')}</span>}
      {!item.isBackwards && item.alg.isSetup && swap && (
        <span className="text-[13px] text-muted">{t(swap.isInterchange ? 'learn.insertHint' : 'learn.setupHint', { name: swap.name })}</span>
      )}
      {!item.isBackwards && item.answer !== item.alg.text && (
        <span className="text-sm text-muted">
          <Alg size={set.size}>{item.answer}</Alg>
        </span>
      )}
      {item.isOwn && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-accent-text">{t('learn.custom')}</span>}
      {inverse && (
        <span className="text-sm">
          {t('train.inverse')} <Alg className="font-semibold" size={set.size}>{inverse}</Alg>
        </span>
      )}
    </>
  )
}

type ScrambleState = { status: 'making' } | { status: 'done'; scramble: string } | { status: 'failed' }

/** A 3x3 scramble for the case, from the solver: it does not show the alg. */
function SetupScramble({ item, data }: { item: TrainCase; data: DeckData }) {
  const { t } = useTranslation()
  const request = useMemo(() => setupRequest(data.deck.set, item.moves), [data.deck.set, item.moves])
  const [state, setState] = useState<ScrambleState>({ status: 'making' })
  useEffect(() => {
    if (!request) return
    let isCurrent = true
    setupScramble(request.state).then(
      (scramble) => isCurrent && setState({ status: 'done', scramble: [scramble, request.after].filter(Boolean).join(' ') }),
      () => isCurrent && setState({ status: 'failed' }),
    )
    return () => {
      isCurrent = false
    }
  }, [request])
  if (!request) return null
  return (
    <section className="rounded-card border border-border bg-surface px-4 py-3">
      <h2 className="text-[13px] text-muted">{t('train.setup')}</h2>
      <p aria-live="polite" className="min-h-6">
        {state.status === 'done' ? (
          <Alg className="font-semibold" size={data.deck.set.size}>{state.scramble || t('train.setupNone')}</Alg>
        ) : (
          <span className="text-sm text-muted">{t(state.status === 'making' ? 'train.setupMaking' : 'train.setupFailed')}</span>
        )}
      </p>
    </section>
  )
}
