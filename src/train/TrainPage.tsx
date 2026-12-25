// The alg trainer: the decks, and the choice of mode and cases for one of them.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { primaryButton, Row, secondaryButton, Section, SegmentedControl, SwitchRow } from '../components/controls.tsx'
import { dangerButton, Dialog } from '../components/Dialog.tsx'
import { Icon } from '../components/Icon.tsx'
import { METHODS, toDisplay, type MethodId, type PieceType } from '../cube'
import { db } from '../data/db.ts'
import { Alg } from '../learn/Blocks.tsx'
import { findCaseSet } from '../methods/cases.ts'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { readyCards } from '../review/schedule.ts'
import { ALL_PIECE_TYPES } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { caseToken, chosenQueue, deckId, decksOf, filterCases, isWeakCase, NO_FILTER, type DeckPart, type TrainCase } from './deck.ts'
import { MAX_LIST_NAME, newListId, removeList, saveList, type CaseList } from './lists.ts'
import { useClock, useNow } from '../review/useNow.ts'
import { Countdown } from '../review/Waiting.tsx'
import { parseCaseList, useCaseName } from './names.ts'
import { deckPath, readChoice, useDeck, useDeckName, writeChoice, type DeckData, type Mode } from './useDeck.ts'

export function TrainPage() {
  const { t } = useTranslation()
  const [{ learning }] = useUserSettings()
  const [show, setShow] = useState<'learning' | 'all'>('learning')
  const groups = ALL_PIECE_TYPES.map((type) => ({
    type,
    methods: METHODS[type].map(({ id }) => id).filter((id) => (show === 'all' || learning[type].includes(id)) && findCaseSet(type, id)),
  })).filter(({ methods }) => methods.length > 0)
  return (
    <Page
      title={t('pages.train.title')}
      actions={
        <SegmentedControl
          label={t('learn.show')}
          options={[
            { value: 'learning', label: t('learn.learning') },
            { value: 'all', label: t('learn.all') },
          ]}
          value={show}
          onChange={setShow}
        />
      }
    >
      <p className="text-muted">{t('pages.train.text')}</p>
      {groups.length === 0 && (
        <div className="rounded-card border border-dashed border-border px-4 py-8 text-center">
          <p className="font-semibold">{t('train.noSets')}</p>
          <p className="mt-1 text-[13px] text-muted">{t('train.noSetsText')}</p>
          <Link to="/settings/learning" className="mt-2 inline-flex min-h-11 items-center font-semibold text-accent-text">
            {t('train.chooseMethods')}
          </Link>
        </div>
      )}
      {groups.map(({ type, methods }) => (
        <section key={type}>
          <h2 className="mb-2 text-[13px] font-semibold text-muted">{t(`pieces.${type}`)}</h2>
          <ul className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
            {methods.flatMap((method) =>
              decksOf(findCaseSet(type, method)!).map(({ part }) => (
                <li key={`${method}/${part}`}>
                  <DeckRow type={type} method={method} part={part} />
                </li>
              )),
            )}
          </ul>
        </section>
      ))}
    </Page>
  )
}

function DeckRow({ type, method, part }: { type: PieceType; method: MethodId; part: DeckPart }) {
  const { t } = useTranslation()
  const data = useDeck(type, method, part)
  const name = useDeckName()
  const now = useNow(data)
  const set = findCaseSet(type, method)!
  const deck = { set, part }
  const meta = () => {
    if (!data) return t('train.loading')
    const weak = data.cases.filter(({ id }) => isWeakCase(data.stats.get(id))).length
    const parts = [t('train.caseCount', { count: data.cases.length })]
    if (weak) parts.push(t('train.weakCount', { count: weak }))
    return parts.join(' · ')
  }
  const due = data ? readyCards(chosenQueue(data.cases, data.cases, data.progress, now, data.cards.newPerDay)).length : 0
  return (
    <Link to={deckPath(deck)} className="flex min-h-15 items-center gap-3 px-4 py-2.5 -outline-offset-2">
      <span className="flex flex-1 flex-col">
        <span className="font-semibold">{name(deck)}</span>
        <span className="text-[13px] text-muted">{part === 'specials' ? `${t('train.specialsHint')} · ${meta()}` : meta()}</span>
      </span>
      {due > 0 && (
        <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-on-accent">{t('train.dueBadge', { count: due })}</span>
      )}
      <Icon name="forward" size={16} />
    </Link>
  )
}

export function DeckPage({ part }: { part: DeckPart }) {
  const { type = '', method = '' } = useParams()
  const data = useDeck(type, method, part)
  if (data === null) return <NotFoundPage />
  return <DeckChoice data={data} type={type} method={method} part={part} />
}

function DeckChoice({ data, type, method, part }: { data: DeckData | undefined; type: string; method: string; part: DeckPart }) {
  const { t } = useTranslation()
  const name = useDeckName()
  const [now, tick] = useClock(data)
  const [params, setParams] = useSearchParams()
  const choice = readChoice(params)
  const set = findCaseSet(type, method)!
  const title = name({ set, part })
  if (!data) return <Page title={title} back="/train">{null}</Page>

  const { deck, cases, stats, progress, lists, letters, cards } = data
  const list = lists.find(({ id }) => id === choice.filter.list)
  const filter = list ? choice.filter : { ...choice.filter, list: '' }
  const change = (changes: Partial<{ mode: Mode } & typeof filter>) => {
    const { mode = choice.mode, ...rest } = changes
    setParams(writeChoice({ mode, filter: { ...filter, ...rest } }), { replace: true, preventScrollReset: true, flushSync: true })
  }
  const chosen = filterCases(cases, filter, stats, list && new Set(list.cases))
  const queue = chosenQueue(cases, chosen, progress, now, cards.newPerDay)
  const isWaiting = choice.mode === 'srs' && queue.waiting.length > 0
  const count = choice.mode === 'drill' ? chosen.length : readyCards(queue).length
  const query = writeChoice({ mode: choice.mode, filter })
  const firsts = [...new Set(cases.map((item) => item.letters[0]).filter(Boolean))]
  const seconds = [...new Set(cases.map((item) => item.letters[1]).filter(Boolean))]
  const byDisplay = (a: string, b: string) => (toDisplay(a, letters) < toDisplay(b, letters) ? -1 : 1)

  const letterRow = (field: 'first' | 'second', options: string[]) => (
    <div className="flex min-h-13 items-center gap-3 px-3.5 py-2">
      <label htmlFor={field} className="flex-1">
        {t(`drill.${field}`)}
      </label>
      <select
        id={field}
        value={filter[field]}
        onChange={(event) => change({ [field]: event.target.value })}
        className="h-11 rounded-chip border border-border bg-surface px-3 font-mono text-base"
      >
        <option value="">{t('drill.any')}</option>
        {options.sort(byDisplay).map((letter) => (
          <option key={letter} value={letter}>
            {toDisplay(letter, letters)}
          </option>
        ))}
      </select>
    </div>
  )

  return (
    <Page title={title} back="/train">
      <Section title={t('drill.how')}>
        <Row label={t('train.mode')}>
          <SegmentedControl
            label={t('train.mode')}
            options={[
              { value: 'srs', label: t('train.srs') },
              { value: 'drill', label: t('train.drill') },
            ]}
            value={choice.mode}
            onChange={(mode) => change({ mode })}
          />
        </Row>
      </Section>
      <p className="-mt-3 mx-1 text-xs text-muted">{t(choice.mode === 'drill' ? 'train.drillHint' : 'train.srsHint', { count: cards.newPerDay })}</p>
      <Section title={t('train.which')}>
        {firsts.length > 0 && letterRow('first', firsts)}
        {seconds.length > 0 && letterRow('second', seconds)}
        <SwitchRow label={t('train.weakOnly')} hint={t('train.weakHint')} checked={filter.weak} onChange={(weak) => change({ weak })} />
        {lists.length > 0 && (
          <div className="flex min-h-13 items-center gap-3 px-3.5 py-2">
            <label htmlFor="list" className="flex-1">
              {t('train.list')}
            </label>
            <select
              id="list"
              value={filter.list}
              onChange={(event) => change({ list: event.target.value })}
              className="h-11 max-w-[60%] rounded-chip border border-border bg-surface px-3 text-base"
            >
              <option value="">{t('train.anyList')}</option>
              {lists.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </Section>
      <div aria-live="polite" className="flex flex-col gap-2">
        {count > 0 ? (
          <Link to={`${deckPath(deck)}/session${query ? `?${query}` : ''}`} className={primaryButton}>
            {choice.mode === 'drill'
              ? t('train.startDrill', { count })
              : t('train.startSrs', { count, due: count - queue.fresh.length, fresh: queue.fresh.length })}
          </Link>
        ) : (
          !isWaiting && (
            <p role="status" className="py-3 text-center text-muted">
              {chosen.length === 0 ? t('train.none') : t('train.nothingDue')}
            </p>
          )
        )}
      </div>
      {/* Outside the live region: a screen reader must not read every change. */}
      {isWaiting && (
        <p className="-mt-3 text-center text-sm text-muted">
          <Countdown what="case" queue={queue} progress={progress} now={now} onTick={tick} isRest={count > 0} />
        </p>
      )}
      <Section title={t('train.lists')} note={t('train.listsHint')}>
        {lists.map((item) => (
          <Link
            key={item.id}
            to={`${deckPath(deck)}/lists/${item.id}`}
            className="flex min-h-13 items-center gap-3 px-3.5 py-2 -outline-offset-2"
          >
            <span className="flex-1">{item.name}</span>
            <span className="text-sm text-muted">{t('train.caseCount', { count: item.cases.length })}</span>
            <Icon name="forward" size={16} />
          </Link>
        ))}
        <Link to={`${deckPath(deck)}/lists/new`} className="flex min-h-13 items-center px-3.5 py-2 font-semibold text-accent-text -outline-offset-2">
          {t('train.newList')}
        </Link>
      </Section>
      <CaseTable data={data} chosen={chosen} />
    </Page>
  )
}

const SHOWN = 60

/** The chosen cases with their stats. */
function CaseTable({ data, chosen }: { data: DeckData; chosen: TrainCase[] }) {
  const { t } = useTranslation()
  const caseName = useCaseName()
  const [isAll, setAll] = useState(false)
  const { deck, stats } = data
  const shown = isAll ? chosen : chosen.slice(0, SHOWN)
  if (!chosen.length) return null
  return (
    <section>
      <h2 className="mb-2 text-[13px] font-semibold text-muted">{t('train.cases', { count: chosen.length })}</h2>
      <ul className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
        {shown.map((item) => {
          const own = stats.get(item.id)!
          const content = (
            <>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-mono font-bold text-accent-text">
                  {caseName(item, deck)}
                  {item.kind === 'second' && <span className="ml-2 font-sans text-xs font-semibold text-muted">{t('train.second')}</span>}
                </span>
                <span className="text-[13px] text-muted">
                  {own.seen ? t('train.seen', { count: own.seen, percent: Math.round((100 * own.passed) / own.seen) }) : t('train.notSeen')}
                </span>
              </span>
              {isWeakCase(own) && <span className="rounded-full border border-hard px-2.5 py-1 text-xs font-semibold">{t('train.weak')}</span>}
              {item.isOwn && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-accent-text">{t('learn.custom')}</span>}
            </>
          )
          return (
            <li key={item.id}>
              {item.algCase ? (
                <Link
                  to={`/learn/${deck.set.id}/${item.algCase}`}
                  className="flex min-h-15 items-center gap-3 px-3.5 py-2 -outline-offset-2"
                >
                  {content}
                  <Icon name="forward" size={16} />
                </Link>
              ) : (
                <div className="flex min-h-15 items-center gap-3 px-3.5 py-2">
                  {content}
                  <Alg className="text-sm text-muted" size={deck.set.size}>{item.alg.text}</Alg>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {!isAll && chosen.length > SHOWN && (
        <button type="button" onClick={() => setAll(true)} className={`${secondaryButton} mt-2 w-full`}>
          {t('train.showAll', { count: chosen.length })}
        </button>
      )}
    </section>
  )
}

export function ListPage({ part }: { part: DeckPart }) {
  const { type = '', method = '', list = '' } = useParams()
  const data = useDeck(type, method, part)
  if (data === null) return <NotFoundPage />
  if (!data) return null
  const existing = data.lists.find(({ id }) => id === list)
  if (list !== 'new' && !existing) return <NotFoundPage />
  return <ListEditor key={existing?.id ?? 'new'} data={data} existing={existing ?? null} />
}

function ListEditor({ data, existing }: { data: DeckData; existing: CaseList | null }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { deck, cases, letters } = data
  const tokenOf = new Map(cases.map((item) => [item.key, caseToken(item, letters)]))
  const start = existing ? existing.cases.flatMap((key) => tokenOf.get(key) ?? []).join(' ') : (params.get('cases') ?? '')
  const [name, setName] = useState(existing?.name ?? '')
  const [text, setText] = useState(start)
  const [isDeleting, setDeleting] = useState(false)
  const [hasFailed, setFailed] = useState(false)
  const back = deckPath(deck)
  const { keys, unknown } = parseCaseList(text, cases, letters)
  const canSave = name.trim() !== '' && keys.length > 0 && unknown.length === 0
  const example = cases.slice(0, 3).map((item) => caseToken(item, letters)).join(' ')

  const save = () => {
    const id = existing?.id ?? `${newListId()}`
    saveList(db, { id, deck: existing?.deck ?? deckId(deck), name: name.trim(), cases: keys }).then(
      () => void navigate(`${back}?${writeChoice({ mode: params.get('mode') === 'drill' ? 'drill' : 'srs', filter: { ...NO_FILTER, list: id } })}`),
      () => setFailed(true),
    )
  }
  const remove = () => {
    removeList(db, existing!.id).then(
      () => void navigate(back),
      () => setFailed(true),
    )
  }
  return (
    <Page title={existing ? existing.name : t('train.newList')} back={back}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (canSave) save()
        }}
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="list-name" className="text-[13px] font-semibold text-muted">
            {t('train.listName')}
          </label>
          <input
            id="list-name"
            value={name}
            maxLength={MAX_LIST_NAME}
            onChange={(event) => setName(event.target.value)}
            className="h-11 rounded-button border-[1.5px] border-border bg-surface px-3.5 text-base"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="list-cases" className="text-[13px] font-semibold text-muted">
            {t('train.listCases')}
          </label>
          <textarea
            id="list-cases"
            aria-describedby="list-cases-hint"
            value={text}
            rows={4}
            onChange={(event) => setText(event.target.value)}
            lang="en"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="rounded-button border-[1.5px] border-border bg-surface px-3.5 py-2.5 font-mono text-base uppercase"
          />
          <p id="list-cases-hint" className="text-xs text-muted">
            {t(deck.set.byPair || deck.part === 'specials' ? 'train.listCasesHint' : 'train.listCasesHintLetters', { example })}
          </p>
          <p role="status" className={`text-sm ${unknown.length ? 'text-danger' : 'text-muted'}`}>
            {unknown.length
              ? t('train.unknownCases', { cases: unknown.join(', ') })
              : keys.length
                ? t('train.caseCount', { count: keys.length })
                : ''}
          </p>
        </div>
        {hasFailed && (
          <p role="alert" className="text-sm text-danger">
            {t('pairs.failed')}
          </p>
        )}
        <button type="submit" disabled={!canSave} className={`${primaryButton} disabled:opacity-50`}>
          {t('train.saveList')}
        </button>
        {existing && (
          <button type="button" onClick={() => setDeleting(true)} className={secondaryButton}>
            {t('train.deleteList')}
          </button>
        )}
      </form>
      {isDeleting && (
        <Dialog title={t('train.deleteTitle', { name: existing!.name })} onClose={() => setDeleting(false)}>
          <p className="text-[15px] text-muted">{t('train.deleteText')}</p>
          <div className="flex flex-col gap-2">
            <button type="button" onClick={remove} className={dangerButton}>
              {t('train.deleteList')}
            </button>
            <button type="button" onClick={() => setDeleting(false)} className={secondaryButton}>
              {t('common.cancel')}
            </button>
          </div>
        </Dialog>
      )}
    </Page>
  )
}
