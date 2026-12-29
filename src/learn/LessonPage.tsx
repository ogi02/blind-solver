import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router'
import { Chips, secondaryButton } from '../components/controls.tsx'
import { Disclosure } from '../components/Disclosure.tsx'
import { Icon } from '../components/Icon.tsx'
import { ImportMessage } from '../components/ImportMessage.tsx'
import { pieceName, stickerName, toDisplay, type CubeSize } from '../cube'
import { download } from '../data/download.ts'
import { useStorageFailed } from '../data/live.ts'
import { LoadingCases } from '../methods/LoadingCases.tsx'
import { defaultAlg, findCaseSet, overrideId, useCaseSet, useOverrides, type CaseSet, type Overrides } from '../methods/cases.ts'
import { sheetFileName, toSheetCsv } from '../methods/commSheet.ts'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { longMethodName } from '../settings/labels.ts'
import { useUserSettings } from '../settings/store.ts'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { PlaceScope } from '../shell/PlaceScope.tsx'
import { usePlaceState, useShowOpened } from '../shell/usePlace.ts'
import { isSamePiece } from '../train/deck.ts'
import { Alg, Blocks, CaseText } from './Blocks.tsx'
import { ChapterView } from './ChapterView.tsx'
import { bufferOf, cutTyped, findPairs, readTyped } from './findPair.ts'
import { getLesson } from './lesson.ts'
import { LettersLink } from './LettersLink.tsx'
import { BIG_BLIND, FAILS, LESSON_TYPES, PATH, pathOf, type LessonStep } from './path.ts'
import { StepBar } from './PathParts.tsx'
import type { Choice } from './takeOver.ts'
import { useChapterIndex } from './useChapterIndex.ts'
import { TipAlgs } from './UseThisOne.tsx'

const VIEWS = ['lesson', 'algs', 'tips'] as const
type View = (typeof VIEWS)[number]

/** With `step` it is part of the learning path: with practice at the end, and the way to the next step. */
export function LessonPage({ step }: { step?: LessonStep }) {
  const { t, i18n } = useTranslation()
  const address = useParams()
  const type = step ? LESSON_TYPES[step] : (address.type ?? '')
  const method = step ? 'op' : (address.method ?? '')
  const [params] = useSearchParams()
  const { state } = useLocation()
  const { from, backState } = useOrigin()
  const set = findCaseSet(type, method)
  // Here and not in the tips, so that "Undo" is still there after a look at the algs.
  const [choices, setChoices] = useState<readonly Choice[]>([])
  const lesson = getLesson(`${type}/${method}`, i18n.language)
  const chapters = (step ? lesson?.all : lesson?.chapters) ?? []
  const index = useChapterIndex(`${type}/${method}`, chapters, step)
  if (!set || !lesson) return <NotFoundPage />

  // Only texts that lead to lessons are a way back.
  const isFromText = !step && [PATH, BIG_BLIND, FAILS].some((address) => from?.startsWith(address))
  const view: View = VIEWS.find((name) => name === params.get('view')) ?? 'lesson'
  // Both lessons on OP explained parity before #101.
  if (set.id === 'corner/op' && view === 'lesson' && params.get('chapter') === 'parity') {
    return <Navigate to={`${step ? pathOf('edges') : '/learn/edge/op'}?chapter=parity`} replace state={state} />
  }
  const chapter = chapters[index].id
  return (
    <Page
      title={step ? t(`path.steps.${step}`) : `${longMethodName(set.type, set.method)}: ${t(`pieces.${set.type}`)}`}
      back={isFromText ? from! : '/learn'}
      backState={isFromText ? backState : undefined}
      actions={
        <LettersLink type={set.type} className="flex min-h-11 items-center rounded-chip px-2 text-sm font-semibold text-accent-text">
          {t('learn.letters')}
        </LettersLink>
      }
    >
      {step && <StepBar step={step} />}
      <nav aria-label={t('learn.views')} className="-mt-2 flex border-b border-border">
        {VIEWS.map((name) => (
          <Link
            key={name}
            to={name === 'lesson' ? `?chapter=${chapter}` : `?view=${name}&chapter=${chapter}`}
            replace
            state={{ keepFocus: true, from, backState }}
            aria-current={name === view ? 'page' : undefined}
            className={`-mb-px flex min-h-11 items-center border-b-2 px-3.5 text-sm font-semibold ${name === view ? 'border-accent-strong' : 'border-transparent text-muted'}`}
          >
            {t(`learn.${name}`)}
          </Link>
        ))}
      </nav>
      {view === 'lesson' && (
        <ChapterView name={set.id} chapters={chapters} index={index} type={set.type} set={set} step={step}>
          {chapter === 'letters' && !step && <LettersLink type={set.type}>{t('learn.allLetters')}</LettersLink>}
        </ChapterView>
      )}
      {view === 'algs' && (set.byPair ? <PairAlgs set={set} chapter={chapter} /> : <Algs set={set} chapter={chapter} base={step ? pathOf(step) : `/learn/${set.id}`} />)}
      {view === 'tips' &&
        lesson.tips.map(({ id, title, blocks }) => (
          <section key={id} className="flex max-w-prose flex-col gap-2.5 leading-6">
            <h2 className="text-lg font-semibold">{title}</h2>
            <TipAlgs value={{ set, choices, setChoices }}>
              <PlaceScope name={`tips/${id}`}>
                <Blocks blocks={blocks} type={set.type} set={set} />
              </PlaceScope>
            </TipAlgs>
          </section>
        ))}
    </Page>
  )
}

const findCase = (letters: string) => document.getElementById(`case-${letters}`)

type AlgsProps = { set: CaseSet; chapter: string; base: string }

/** Waits a moment for the user's own algs. If the storage cannot be read, the page says so, and the app's are still of use. */
function Algs(props: AlgsProps) {
  const overrides = useOverrides(props.set)
  const hasFailed = useStorageFailed()
  return (overrides || hasFailed) && <AlgList {...props} overrides={overrides} />
}

/** `base` is the address of the lesson. */
function AlgList({ set, chapter, base, overrides }: AlgsProps & { overrides: Overrides | null }) {
  const { t } = useTranslation()
  const [{ letters, showAdjustedLetters }] = useUserSettings()
  // By the user's own letters, because that is how a case is looked up.
  const display = (letter: string) => toDisplay(letter, letters)
  const cases = Object.keys(set.cases).sort((a, b) => (display(a) < display(b) ? -1 : 1))

  const { from, backState } = useOrigin()
  useShowOpened(findCase)

  return (
    <>
      {set.swap && (
        <AlgCard
          title={t(set.swap.isInterchange ? 'learn.interchange' : 'learn.swap', { name: set.swap.name })}
          alg={set.swap.alg}
          size={set.size}
          note={set.swap.isInterchange ? t('learn.backwards') : undefined}
        />
      )}
      {set.parity && (
        <AlgCard
          title={set.closingTarget ? t('learn.oddTargets', { letter: toDisplay(set.closingTarget, letters) }) : t('learn.parity')}
          alg={set.parity}
          size={set.size}
        />
      )}
      <ul className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
        {cases.map((letter) => {
          const own = overrides?.get(overrideId(set, letter))
          const alg = own ?? defaultAlg(set, letter)
          const partner = showAdjustedLetters && set.secondTarget?.[letter]
          return (
            <li key={letter}>
              <Link
                id={`case-${letter}`}
                to={`${base}/${letter}?chapter=${chapter}`}
                state={{ from, backState }}
                className="flex min-h-15 items-center gap-3 px-3.5 py-2 -outline-offset-2"
              >
                <CaseText type={set.type} size={set.size} letter={letter}>
                  {alg.text ? (
                    <Alg className="font-semibold" size={set.size}>{alg.text}</Alg>
                  ) : (
                    <span className="text-muted">{t(set.swap?.isInterchange ? 'learn.noInsert' : 'learn.noSetup')}</span>
                  )}
                  {set.special?.includes(letter) && !alg.isSetup && (
                    <span className="block text-[13px] text-muted">{t(set.swap?.isInterchange ? 'learn.special' : 'learn.whole', { name: set.swap?.name })}</span>
                  )}
                  {partner && <span className="block text-[13px] text-muted">{t('learn.second', { letter: display(partner) })}</span>}
                </CaseText>
                {own && <CustomBadge />}
                <Icon name="forward" size={16} />
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** The algs of a pair set come in a file of their own. */
function PairAlgs({ set, chapter }: { set: CaseSet; chapter: string }) {
  const loaded = useCaseSet(set.type, set.method)
  const overrides = useOverrides(set)
  const hasFailed = useStorageFailed()
  return loaded && (overrides || hasFailed) ? <PairList set={loaded} chapter={chapter} overrides={overrides} /> : <LoadingCases set={set} />
}

/** Pairs of targets: too many for one list, so by their first letter, or found by typing them. */
function PairList({ set, chapter, overrides }: { set: CaseSet; chapter: string; overrides: Overrides | null }) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const [params, setParams] = useSearchParams()
  const [isMoreOpen, setMoreOpen] = usePlaceState('more', false)
  const display = (pair: string) => toDisplay(pair, letters)
  const byDisplay = (a: string, b: string) => (display(a) < display(b) ? -1 : 1)
  const pairs = Object.keys(set.cases).sort(byDisplay)
  const firsts = [...new Set(pairs.map((pair) => pair[0]))]
  const buffer = bufferOf(set)

  const { from, backState } = useOrigin()
  const { key, state } = useLocation() as { key: string; state: { opened?: string; isTyping?: boolean } | null }
  // The address follows a moment after the letters, so while typing the field does not follow the address.
  const [query, setQuery] = useState(() => readTyped(params.get('pair') ?? ''))
  const [shownKey, setShownKey] = useState(key)
  if (key !== shownKey) {
    setShownKey(key)
    if (!state?.isTyping) setQuery(readTyped(params.get('pair') ?? ''))
  }
  const typed = readTyped(query)
  const found = typed ? findPairs(set, typed, letters) : null
  const problem = found && 'problem' in found ? found : null

  // Back from one of them. After a reload, the pair that is typed.
  const opened = state?.opened
  const returned = useShowOpened(findCase, true, found && 'pairs' in found && typed.length === 2 ? found.pairs[0] : undefined)
  const asked = params.get('first') ?? ''
  const first = opened?.[0] ?? (firsts.includes(asked) ? asked : firsts[0])

  const shown = problem ? [] : pairs.filter((pair) => (found && 'pairs' in found ? found.pairs.includes(pair) : pair[0] === first))
  const choose = (letter: string) =>
    setParams((old) => ({ ...Object.fromEntries(old), first: letter }), { replace: true, state: { keepFocus: true, from, backState } })
  const type = (value: string) => {
    const text = cutTyped(value)
    if (text === query) return
    setQuery(text)
    setParams(
      (old) => {
        const { pair: _, ...others } = Object.fromEntries(old)
        const next = readTyped(text)
        // Without what was typed, the list is at the first letter of the pair that was opened.
        const isReturned = returned !== undefined && found && 'pairs' in found && found.pairs.includes(returned)
        return { ...others, first: isReturned ? returned[0] : first, ...(next && { pair: next }) }
      },
      { replace: true, preventScrollReset: true, state: { keepFocus: true, isTyping: true, from, backState } },
    )
  }
  const message = () => {
    if (problem?.problem === 'unknown') return t('learn.noPairLetters')
    if (problem?.problem === 'double') return t('learn.noPairDouble', { letters: typed })
    if (problem) return t('learn.noPairBuffer', { letters: typed, letter: problem.letter, piece: pieceName(set.size, set.type, buffer) })
    return found && t('learn.pairCount', { count: shown.length })
  }

  const list = shown.length > 0 && (
    <ul key="list" className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
      {shown.map((pair) => {
        const own = overrides?.get(overrideId(set, pair))
        const alg = own ?? defaultAlg(set, pair)
        return (
          <li key={pair}>
            <Link
              id={`case-${pair}`}
              to={`/learn/${set.id}/${pair}?${new URLSearchParams({ chapter, ...(typed && { pair: typed }) })}`}
              state={{ from, backState }}
              className="flex min-h-15 items-center gap-3 px-3.5 py-2 -outline-offset-2"
            >
              <CaseText type={set.type} size={set.size} letter={pair}>
                <Alg className="font-semibold" size={set.size}>{alg.text}</Alg>
                {isSamePiece(set, pair) && (
                  <span className="block text-[13px] text-muted">
                    {t(set.type === 'edge' ? 'learn.flips' : 'learn.twists', { buffer: pieceName(set.size, set.type, buffer), piece: pieceName(set.size, set.type, pair[0]) })}
                  </span>
                )}
              </CaseText>
              {own && <CustomBadge />}
              <Icon name="forward" size={16} />
            </Link>
          </li>
        )
      })}
    </ul>
  )
  const more = (
    <Fragment key="more">
      <ImportMessage target={set.id} />
      <Disclosure title={t('learn.more')} isOpen={isMoreOpen} onToggle={setMoreOpen}>
        <div className="flex flex-col gap-3.5 px-3.5 py-3">
          <section>
            <h3 className="text-[13px] text-muted">{t('learn.buffer')}</h3>
            <p className="font-semibold">
              {stickerName(set.size, set.type, buffer)} <span className="font-mono text-accent-text">{display(buffer)}</span>
            </p>
          </section>
          {set.parity && (
            <section>
              <h3 className="text-[13px] text-muted">{t('learn.parity')}</h3>
              <p>
                <Alg className="font-semibold" size={set.size}>{set.parity}</Alg>
              </p>
              <p className="text-[13px] text-muted">{t('learn.parityPairs', { letter: display(set.lastTarget ?? '') })}</p>
            </section>
          )}
          <div className="flex flex-wrap gap-2.5 *:flex-1">
            <Link to={`/learn/${set.id}/import?chapter=${chapter}`} state={{ from, backState }} className={`${secondaryButton} text-center`}>
              {t('sheet.open')}
            </Link>
            <button
              type="button"
              disabled={!overrides}
              className={`${secondaryButton} disabled:text-muted`}
              onClick={() => overrides && download(toSheetCsv(set, overrides, letters), 'text/csv', sheetFileName(set))}
            >
              {t('sheet.export')}
            </button>
          </div>
        </div>
      </Disclosure>
    </Fragment>
  )

  return (
    <>
      {/* In one line, so that every result ends above the phone's keyboard. */}
      <div className="flex items-center gap-3">
        <label htmlFor="pair" className="text-[13px] font-semibold text-muted">
          {t('learn.findPair')}
        </label>
        <input
          id="pair"
          type="search"
          value={query}
          // No maxLength: it would cut a pasted "B F" before the space is taken out.
          onChange={(event) => type(event.target.value)}
          lang="en"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="h-11 w-32 rounded-button border-[1.5px] border-border bg-surface px-3.5 font-mono text-base uppercase"
        />
      </div>
      {!typed && (
        <Chips
          label={t('learn.firstLetter')}
          options={firsts.map((letter) => ({ value: letter, label: display(letter) }))}
          value={first}
          onChange={choose}
        />
      )}
      {/* Always there, so that screen readers hear every change while typing. */}
      <p role="status" className="text-sm text-muted empty:hidden">
        {message()}
      </p>
      {/* What is typed is looked up, so nothing comes before its result. The keys keep the message and the row as they are. */}
      {typed ? [list, more] : [more, list]}
    </>
  )
}

function CustomBadge() {
  const { t } = useTranslation()
  return <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-accent-text">{t('learn.custom')}</span>
}

function AlgCard({ title, alg, size, note }: { title: string; alg: string; size: CubeSize; note?: string }) {
  return (
    <section className="rounded-card border border-border bg-surface px-4 py-3.5">
      <h2 className="text-[13px] text-muted">{title}</h2>
      <p>
        <Alg className="font-semibold" size={size}>{alg}</Alg>
      </p>
      {note && <p className="text-[13px] text-muted">{note}</p>}
    </section>
  )
}

