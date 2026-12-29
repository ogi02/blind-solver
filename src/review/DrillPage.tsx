// Free practice. Nothing here is saved, so it cannot change when cards are due.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { primaryButton, Row, secondaryButton, Section, SegmentedControl, SwitchRow } from '../components/controls.tsx'
import { usePairs, type Pairs } from '../pairs/pairs.ts'
import { useScreenOn } from '../scramble/useWakeLock.ts'
import type { UserSettings } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page, StorageNotice } from '../shell/Page.tsx'
import { useReviews, type Grade, type Review } from './logs.ts'
import { pairCards, pairsWith, type Asks, type PairCard } from './pairCards.ts'
import { getProgress, isWeak, sameAnswer } from './schedule.ts'
import { Answer, bigButton, Finished, FlashCard, GradeButtons, Numbers, PairList, PairText, SessionFrame, ShowButton, WordText } from './Session.tsx'
import { useTapGuard } from './useTapGuard.ts'

type Filter = { weak: boolean; first: string; second: string; asks: Asks; typing: boolean }

const readFilter = (params: URLSearchParams): Filter => ({
  weak: params.has('weak'),
  first: params.get('first') ?? '',
  second: params.get('second') ?? '',
  asks: params.get('asks') === 'pair' ? 'pair' : 'word',
  typing: params.has('typing'),
})
const writeFilter = ({ weak, first, second, asks, typing }: Filter) =>
  new URLSearchParams({
    ...(weak && { weak: '1' }),
    ...(first && { first }),
    ...(second && { second }),
    ...(asks === 'pair' && { asks }),
    ...(typing && { typing: '1' }),
  }).toString()

type Data = { pairs: Pairs; reviews: Review[]; settings: UserSettings }

function filterCards({ pairs, reviews, settings }: Data, { weak, first, second, asks }: Filter): PairCard[] {
  const all = pairCards(pairs, { letters: settings.letters, cards: { ...settings.cards, wordToPair: true } })
  const progress = getProgress(all, reviews, settings.cards.retention)
  return all.filter(
    (card) =>
      card.asks === asks &&
      (!first || card.pair[0] === first) &&
      (!second || card.pair[1] === second) &&
      (!weak || isWeak(progress.get(card.id))),
  )
}

function useData(): Data | null {
  const [settings] = useUserSettings()
  const pairs = usePairs()
  const reviews = useReviews()
  return pairs && reviews && { pairs, reviews, settings }
}

/** Chooses what to practise. */
export function DrillPage() {
  const { t } = useTranslation()
  const data = useData()
  const [params, setParams] = useSearchParams()
  const filter = readFilter(params)
  const change = (changes: Partial<Filter>) =>
    setParams(writeFilter({ ...filter, ...changes }), { replace: true, preventScrollReset: true, flushSync: true })
  if (!data) return <Page title={t('drill.title')} back="/">{null}</Page>

  const count = filterCards(data, filter).length
  const letters = [...data.settings.letters].sort()
  const letterRow = (name: 'first' | 'second') => (
    <div className="flex min-h-13 items-center gap-3 px-3.5 py-2">
      <label htmlFor={name} className="flex-1">
        {t(`drill.${name}`)}
      </label>
      <select
        id={name}
        value={filter[name]}
        onChange={(event) => change({ [name]: event.target.value })}
        className="h-11 rounded-chip border border-border bg-surface px-3 text-base"
      >
        <option value="">{t('drill.any')}</option>
        {letters.map((letter) => (
          <option key={letter}>{letter}</option>
        ))}
      </select>
    </div>
  )
  return (
    <Page title={t('drill.title')} back="/">
      <p className="text-muted">{t('review.drillHint')}</p>
      <Section title={t('drill.which')}>
        <Row label={t('drill.cards')}>
          <SegmentedControl
            label={t('drill.cards')}
            options={[
              { value: 'all', label: t('drill.all') },
              { value: 'weak', label: t('drill.weak') },
            ]}
            value={filter.weak ? 'weak' : 'all'}
            onChange={(value) => change({ weak: value === 'weak' })}
          />
        </Row>
        {letterRow('first')}
        {letterRow('second')}
      </Section>
      <Section title={t('drill.how')}>
        <Row label={t('drill.asks')}>
          <SegmentedControl
            label={t('drill.asks')}
            options={[
              { value: 'word', label: t('review.pairToWord') },
              { value: 'pair', label: t('review.wordToPair') },
            ]}
            value={filter.asks}
            onChange={(asks) => change({ asks })}
          />
        </Row>
        <SwitchRow label={t('drill.typing')} checked={filter.typing} onChange={(typing) => change({ typing })} />
      </Section>
      {count > 0 ? (
        <Link to={`/drill/cards?${writeFilter(filter)}`} className={primaryButton}>
          {t('drill.start', { count })}
        </Link>
      ) : (
        <p role="status" className="py-3 text-center text-muted">
          {t('drill.none')}
        </p>
      )}
    </Page>
  )
}

export function DrillSessionPage() {
  const data = useData()
  const [params] = useSearchParams()
  if (!data) return <StorageNotice />
  return <DrillSession data={data} filter={readFilter(params)} />
}

function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

const startRound = (cards: readonly PairCard[]) => ({
  queue: shuffle(cards),
  total: cards.length,
  missed: [] as PairCard[],
  turn: 0,
})
const DRILL_GRADES: readonly Grade[] = [1, 3]

function DrillSession({ data, filter }: { data: Data; filter: Filter }) {
  const { t } = useTranslation()
  // The cards of the start: they stay the same while they are practised.
  const [all] = useState(() => filterCards(data, { ...filter, weak: false, first: '', second: '' }))
  const [round, setRound] = useState(() => startRound(filterCards(data, filter)))
  const [isRevealed, setRevealed] = useState(false)
  const { queue, total, missed, turn } = round
  const card = queue.at(0)
  useScreenOn(card !== undefined)
  const setup = `/drill?${writeFilter(filter)}`

  const answer = (isRight: boolean) => {
    setRevealed(false)
    setRound((current) => {
      const [first, ...rest] = current.queue
      return {
        ...current,
        turn: current.turn + 1,
        queue: isRight ? rest : [...rest, first],
        missed: isRight || current.missed.includes(first) ? current.missed : [...current.missed, first],
      }
    })
  }

  if (!card) {
    return (
      <Finished title={t(total ? 'drill.finished' : 'drill.none')}>
        {total > 0 && (
          <Numbers
            items={[
              { name: t('drill.practised'), value: String(total) },
              { name: t('drill.firstTime'), value: `${Math.round((100 * (total - missed.length)) / total)}%`, isAccent: true },
            ]}
          />
        )}
        {missed.length > 0 && <PairList title={t('drill.missed')} pairs={missed.map(({ pair }) => pair)} />}
        <div className="mt-auto flex flex-col gap-2.5">
          {missed.length > 0 && (
            <button type="button" className={primaryButton} onClick={() => setRound(startRound(missed))}>
              {t('drill.missedAgain')}
            </button>
          )}
          <Link to={setup} className={secondaryButton}>
            {t('drill.other')}
          </Link>
          <Link to="/" className={secondaryButton}>
            {t('review.home')}
          </Link>
        </div>
      </Finished>
    )
  }

  const asksWord = card.asks === 'word'
  const question = asksWord ? [...card.pair].join(' ') : card.word
  const answers = asksWord ? [card.word] : pairsWith(all, card.word)
  return (
    <SessionFrame
      title={t('drill.title')}
      closeTo={setup}
      done={total - queue.length}
      total={total}
      tags={[t(asksWord ? 'review.pairToWord' : 'review.wordToPair')]}
    >
      <FlashCard
        key={turn}
        isRevealed={isRevealed}
        onReveal={filter.typing ? undefined : () => setRevealed(true)}
        onSwipe={filter.typing ? undefined : (direction) => answer(direction === 'right')}
        prompt={asksWord ? <PairText>{card.pair}</PairText> : <WordText>{card.word}</WordText>}
        answer={
          isRevealed ? (
            <Answer {...(asksWord ? { word: card.word } : { pairs: answers })} note={card.note} />
          ) : (
            !filter.typing && <span className="text-[15px] text-muted">{t('review.tap')}</span>
          )
        }
      />
      {filter.typing ? (
        <TypedAnswer
          key={`typed ${turn}`}
          question={question}
          label={t(asksWord ? 'pairs.word' : 'drill.pair')}
          answers={answers}
          onReveal={() => setRevealed(true)}
          onAnswer={answer}
        />
      ) : isRevealed ? (
        <GradeButtons grades={DRILL_GRADES} onGrade={(grade) => answer(grade === 3)} />
      ) : (
        <ShowButton
          key={`show ${turn}`}
          label={t(asksWord ? 'review.showWord' : 'review.showPair')}
          question={question}
          onShow={() => setRevealed(true)}
        />
      )}
    </SessionFrame>
  )
}

type TypedAnswerProps = {
  label: string
  question: string
  answers: string[]
  onReveal: () => void
  onAnswer: (isRight: boolean) => void
}

function TypedAnswer({ label, question, answers, onReveal, onAnswer }: TypedAnswerProps) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [isRight, setRight] = useState<boolean | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const guard = useTapGuard(isRight)
  useEffect(() => {
    if (isRight === null) input.current?.focus()
    else nextButton.current?.focus()
  }, [isRight])

  if (isRight === null) {
    return (
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setRight(answers.some((answer) => sameAnswer(answer, text)))
          onReveal()
        }}
      >
        <input
          ref={input}
          aria-label={`${question}: ${label}`}
          placeholder={label}
          value={text}
          onChange={(event) => setText(event.target.value)}
          lang="en"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          className="h-16 min-w-0 flex-1 rounded-button border border-border bg-surface px-4 text-lg"
        />
        <button type="submit" className={`${primaryButton} min-h-16`}>
          {t('drill.check')}
        </button>
      </form>
    )
  }
  const typed = text.trim()
  return (
    <div className="flex flex-col gap-2.5">
      <p role="status" className={`text-center font-semibold ${isRight ? 'text-accent-text' : 'text-danger'}`}>
        {isRight ? t('drill.right') : typed ? t('drill.wrong', { text: typed }) : t('drill.unknown')}
      </p>
      <button ref={nextButton} type="button" onClick={guard(() => onAnswer(isRight))} className={bigButton}>
        {t('drill.next')}
      </button>
      {!isRight && typed && (
        <button type="button" onClick={guard(() => onAnswer(true))} className="min-h-11 text-sm font-semibold text-accent-text">
          {t('drill.countAnyway')}
        </button>
      )}
    </div>
  )
}
