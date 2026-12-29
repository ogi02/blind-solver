// Free practice. Nothing here is saved, so it cannot change when cards are due.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { useKeys } from '../components/keys.ts'
import { primaryButton, Row, secondaryButton, Section, SegmentedControl, SwitchRow } from '../components/controls.tsx'
import { usePairs, type Pairs } from '../pairs/pairs.ts'
import { ignoreHeldEnter } from '../pairs/usePairDraft.ts'
import { useScreenOn } from '../scramble/useWakeLock.ts'
import type { UserSettings } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'
import { useOrigin } from '../shell/origin.ts'
import { BackLink, Page, StorageNotice } from '../shell/Page.tsx'
import { useBackAction } from '../shell/useBackAction.ts'
import { CardEditor, type CardEditorHandle } from './CardEditor.tsx'
import { answerCard, changeCards, countRound, getResult, hasAnswer, isFinished, startRound } from './drill.ts'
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
        <Link to={`/drill/cards?${writeFilter(filter)}`} state={{ from: '/drill', isBefore: true }} className={primaryButton}>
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

const DRILL_GRADES: readonly Grade[] = [1, 3]

function DrillSession({ data, filter }: { data: Data; filter: Filter }) {
  const { t } = useTranslation()
  // The cards of the start: they stay the same while they are practised, unless they are edited here.
  const [all, setAll] = useState(() => filterCards(data, { ...filter, weak: false, first: '', second: '' }))
  const [round, setRound] = useState(() => startRound(filterCards(data, filter)))
  const [isRevealed, setRevealed] = useState(false)
  const { queue, total, turn } = round
  const isOver = isFinished(round)
  useScreenOn(!isOver)
  const setup = `/drill?${writeFilter(filter)}`
  const { isBefore } = useOrigin()

  // Going back shows the result first. No entry of its own in the history, so from there back leads to the choice.
  const hasResult = hasAnswer(round) && !isOver
  const close = () => setRound((current) => ({ ...current, isClosed: true }))
  const [isEditing, setEditing] = useState(false)
  const editor = useRef<CardEditorHandle>(null)
  useBackAction(isEditing ? () => editor.current?.back() : hasResult ? close : undefined)

  const applyEdit = (old: PairCard, saved: { word: string; note: string }) => {
    const edited = { ...old, ...saved, answer: saved.word }
    const change = (card: PairCard) => (card.id === old.id ? edited : card)
    setAll((cards) => cards.map(change))
    setRound((current) => changeCards(current, change))
  }

  const answer = (isRight: boolean) => {
    setRevealed(false)
    setRound((current) => answerCard(current, isRight))
  }

  if (isOver) {
    const { answered, firstTime, missed, next } = getResult(round)
    return (
      <Finished title={t(total ? 'drill.finished' : 'drill.none')}>
        {firstTime !== null && (
          <Numbers
            items={[
              { name: t('drill.practised', { count: answered }), value: String(answered) },
              { name: t('drill.firstTime'), value: `${Math.round(100 * firstTime)}%`, isAccent: true },
            ]}
          />
        )}
        {missed.length > 0 && <PairList title={t('drill.missed')} pairs={missed.map(({ pair }) => pair)} />}
        <div className="mt-auto flex flex-col gap-2.5">
          {next.length > 0 && (
            <button
              type="button"
              className={primaryButton}
              onClick={() => {
                setRevealed(false)
                setRound(startRound(next, true))
              }}
            >
              {t('drill.missedAgain')}
            </button>
          )}
          <BackLink to={setup} inHistory={isBefore} replace className={secondaryButton}>
            {t('drill.other')}
          </BackLink>
          {/* Going back from Home would start another drill. */}
          <Link to="/" replace className={secondaryButton}>
            {t('review.home')}
          </Link>
        </div>
      </Finished>
    )
  }

  const card = queue[0]
  const asksWord = card.asks === 'word'
  const question = asksWord ? [...card.pair].join(' ') : card.word
  const answers = asksWord ? [card.word] : pairsWith(all, card.word)
  return (
    <SessionFrame
      title={t('drill.title')}
      closeTo={setup}
      closeBy={isBefore ? 'back' : 'replace'}
      onClose={hasResult ? close : undefined}
      count={countRound(round)}
      tags={[t(asksWord ? 'review.pairToWord' : 'review.wordToPair')]}
    >
      <FlashCard
        key={turn}
        isRevealed={isRevealed}
        onReveal={filter.typing ? undefined : () => setRevealed(true)}
        onSwipe={filter.typing ? undefined : (direction) => answer(direction === 'right')}
        onEdit={() => setEditing(true)}
        isCovered={isEditing}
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
          isCovered={isEditing}
        />
      ) : isRevealed ? (
        <GradeButtons grades={DRILL_GRADES} onGrade={(grade) => answer(grade === 3)} isCovered={isEditing} />
      ) : (
        <ShowButton
          key={`show ${turn}`}
          label={t(asksWord ? 'review.showWord' : 'review.showPair')}
          question={question}
          onShow={() => setRevealed(true)}
        />
      )}
      {isEditing && (
        <CardEditor
          ref={editor}
          pair={card.pair}
          pairs={data.pairs}
          onSaved={(saved) => applyEdit(card, saved)}
          onClose={() => setEditing(false)}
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
  /** Something is open over the session. Afterwards the focus is on "Next" again. */
  isCovered: boolean
}

function TypedAnswer({ label, question, answers, onReveal, onAnswer, isCovered }: TypedAnswerProps) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [isRight, setRight] = useState<boolean | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const guard = useTapGuard(`${isRight} ${isCovered}`)
  // Only so that Enter, held down, does not go on by itself.
  useKeys({})
  useEffect(() => {
    if (isCovered) return
    if (isRight === null) input.current?.focus()
    else nextButton.current?.focus()
  }, [isRight, isCovered])

  if (isRight === null) {
    return (
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setRight(answers.some((answer) => sameAnswer(answer, text)))
          onReveal()
        }}
        // Held down since "Next".
        onKeyDown={ignoreHeldEnter}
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
