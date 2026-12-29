// The list of pairs, with the editor next to it on wide screens and in its place on others.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'
import { Icon } from '../components/Icon.tsx'
import { ImportMessage } from '../components/ImportMessage.tsx'
import { useIsWide } from '../components/useIsWide.ts'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { isHeld } from '../shell/place.ts'
import { usePlaceState, useShowOpened, useTellOpened } from '../shell/usePlace.ts'
import { PairEditor } from './PairEditor.tsx'
import { countFilled, isDouble, isPairOf, PAIRS_TO_FILL, pairSections, searchPairs, usePairs, type Pairs } from './pairs.ts'

/** Kept while the app is open, for the next time that the list is opened. */
let lastFilter = { query: '', onlyEmpty: false }

export function PairsPage() {
  const { t } = useTranslation()
  const { pair } = useParams()
  const [{ letters }] = useUserSettings()
  const isWide = useIsWide()
  const [saved, showSaved] = useSavedToNext()
  const isEditing = pair !== undefined && !isWide
  useTellOpened('/pairs', isEditing ? pair : undefined)
  if (pair && !isPairOf(letters, pair)) return <NotFoundPage />
  return (
    <Page
      title={t(isEditing ? 'pairs.edit' : 'pages.pairs.title')}
      back={isEditing ? '/pairs' : undefined}
      backState={{ opened: pair, keepFocus: true }}
      actions={
        !isEditing && (
          <Link to="/pairs/import" className="flex min-h-11 items-center rounded-xl border border-border px-3.5 text-sm font-medium">
            {t('pairs.import')}
          </Link>
        )
      }
    >
      {!isEditing && <ImportMessage target="pairs" />}
      <div className="lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-7">
        {!isEditing && <PairList selected={pair} />}
        {/* The same element on every screen, so that rotating a tablet does not lose what was typed. */}
        {(isEditing || isWide) && (
          <section aria-label={t('pairs.edit')} className="relative border-surface-2 lg:sticky lg:top-6 lg:-mr-2 lg:max-h-[calc(100dvh-6.5rem)] lg:scroll-pb-24 lg:overflow-y-auto lg:border-l lg:pr-2 lg:pl-7">
            {/* Outside the editor, which is a new one for every pair, so that screen readers announce it. */}
            <p role="status" className="absolute top-0 right-0 flex h-14 items-center text-sm font-semibold text-accent-text lg:right-2">
              {saved?.next === pair && saved && t('pairs.savedPair', { pair: saved.pair })}
            </p>
            {pair ? <PairEditor key={pair} pair={pair} onSavedToNext={showSaved} /> : <p className="text-sm text-muted">{t('pairs.choose')}</p>}
          </section>
        )}
      </div>
    </Page>
  )
}

const SAVED_FOR = 4000

/** The pair that was just saved, for a short time after the next empty one opened. */
function useSavedToNext() {
  const [saved, setSaved] = useState<{ pair: string; next: string } | null>(null)
  useEffect(() => {
    const timer = setTimeout(() => setSaved(null), SAVED_FOR)
    return () => clearTimeout(timer)
  }, [saved])
  return [saved, (pair: string, next: string) => setSaved({ pair, next })] as const
}

function PairList({ selected }: { selected?: string }) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const pairs = usePairs()
  const [filter, setFilter] = usePlaceState('filter', lastFilter)
  const { query, onlyEmpty } = filter
  const change = (changes: Partial<typeof filter>) => {
    lastFilter = { ...filter, ...changes }
    setFilter(lastFilter)
  }
  const opened = useShowOpened(findCell, pairs !== null)
  useShowNext(pairs !== null, selected)

  if (!pairs) return <div />
  const filled = countFilled(letters, pairs)
  const isShown = (pair: string) => !onlyEmpty || (!pairs.has(pair) && !isDouble(pair))
  const isSearching = query.trim() !== ''
  const sections = pairSections(letters).map((section) => ({ ...section, shown: section.pairs.filter(isShown) }))
  const found = isSearching ? searchPairs(letters, pairs, query).filter(isShown) : []

  return (
    <div>
      <div className="flex items-center gap-2.5">
        <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
          <span className="block h-full rounded-full bg-accent-strong" style={{ width: `${(100 * filled) / PAIRS_TO_FILL}%` }} />
        </span>
        <span className="text-[13px] text-muted">{t('pairs.progress', { filled, total: PAIRS_TO_FILL })}</span>
      </div>

      <div className="sticky top-0 z-10 -mx-5 flex flex-col gap-2 bg-bg px-5 pt-[calc(12px+env(safe-area-inset-top))] pb-2 lg:mx-0 lg:px-0">
        <div className="flex gap-2">
          <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-muted has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-strong">
            <Icon name="search" size={18} />
            <input
              type="search"
              aria-label={t('pairs.search')}
              placeholder={t('pairs.search')}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              value={query}
              onChange={(event) => change({ query: event.target.value })}
              className="h-11 w-full min-w-0 bg-transparent text-base text-text outline-none placeholder:text-muted"
            />
          </label>
          <button
            type="button"
            aria-pressed={onlyEmpty}
            onClick={() => change({ onlyEmpty: !onlyEmpty })}
            className="min-h-11 rounded-xl border-[1.5px] border-border bg-surface px-3.5 text-sm font-semibold aria-pressed:border-accent-strong aria-pressed:bg-accent aria-pressed:text-on-accent"
          >
            {t('pairs.onlyEmpty')}
          </button>
        </div>
        {!isSearching && <JumpBar sections={sections.filter(({ shown }) => shown.length).map(({ letter }) => letter)} opened={opened?.[0]} />}
      </div>

      {isSearching ? (
        <>
          <p role="status" className="mt-2 mb-2 text-[13px] text-muted">
            {t('pairs.found', { count: found.length })}
          </p>
          <PairGrid pairs={found} words={pairs} selected={selected} />
        </>
      ) : (
        <div className="mt-2 flex flex-col gap-4">
          {sections.map(
            ({ letter, pairs: all, shown }) =>
              shown.length > 0 && (
                <section
                  key={letter}
                  id={`pairs-${letter}`}
                  aria-labelledby={`pairs-title-${letter}`}
                  // Skips the layout of sections out of view. The padding leaves room for focus outlines.
                  className="-mx-1 scroll-mt-32 px-1 pb-1 [content-visibility:auto]"
                  style={{ containIntrinsicHeight: `auto ${40 + 60 * Math.ceil(shown.length / 6)}px` }}
                >
                  <div className="mb-2 flex items-baseline justify-between">
                    <h2 id={`pairs-title-${letter}`} tabIndex={-1} className="font-mono text-lg font-bold outline-none">
                      {letter}…
                    </h2>
                    <span className="text-xs text-muted">
                      {t('pairs.sectionProgress', { filled: all.filter((p) => pairs.has(p) && !isDouble(p)).length, total: 23 })}
                    </span>
                  </div>
                  <PairGrid pairs={shown} words={pairs} selected={selected} />
                </section>
              ),
          )}
          {onlyEmpty && filled === PAIRS_TO_FILL && <p className="py-8 text-center text-muted">{t('pairs.allFilled')}</p>}
        </div>
      )}
    </div>
  )
}

function PairGrid({ pairs, words, selected }: { pairs: string[]; words: Pairs; selected?: string }) {
  const { t } = useTranslation()
  const isWide = useIsWide()
  return (
    <ul className="grid grid-cols-6 gap-1.5">
      {pairs.map((pair) => {
        const word = words.get(pair)?.word
        return (
          <li key={pair}>
            <Link
              to={`/pairs/${pair}`}
              id={`pair-${pair}`}
              // On wide screens the list stays, so it must not jump.
              preventScrollReset={isWide}
              // The editor puts the focus in the word field.
              state={word ? undefined : { keepFocus: true }}
              aria-current={pair === selected || undefined}
              className={`scroll-mt-32 scroll-mb-5 flex h-13.5 flex-col items-center justify-center gap-px rounded-chip border px-1 aria-[current=true]:border-accent-strong aria-[current=true]:bg-surface-2 ${word ? 'border-border bg-surface' : 'border-dashed border-border'}`}
            >
              <span className={`font-mono text-sm leading-5 font-bold ${isDouble(pair) && !word ? 'text-muted' : ''}`}>{pair}</span>
              <span className="sr-only">: </span>
              <span className="max-w-full truncate text-[10px] leading-3.5 text-muted">
                {word ?? t('pairs.empty')}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** `opened`: the letter of the pair that was last opened. It is marked until the list is scrolled. */
function JumpBar({ sections, opened }: { sections: string[]; opened?: string }) {
  const { t } = useTranslation()
  const bar = useRef<HTMLElement>(null)
  const [current, setCurrent] = useState(sections[0])
  const key = sections.join('')

  // Marks the section that is being read, and keeps its letter visible in the bar.
  useEffect(() => {
    const update = () => {
      if (opened && key.includes(opened) && isHeld()) return setCurrent(opened)
      const top = (bar.current?.getBoundingClientRect().bottom ?? 0) + 24
      const read = [...key].findLast((letter) => (document.getElementById(`pairs-${letter}`)?.getBoundingClientRect().top ?? Infinity) <= top)
      setCurrent(read ?? key[0])
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [key, opened])
  useEffect(() => {
    const link = bar.current?.querySelector<HTMLElement>('[aria-current]')
    if (link) bar.current!.scrollLeft = link.offsetLeft - bar.current!.clientWidth / 2 + link.clientWidth / 2
  }, [current])

  return (
    <nav ref={bar} aria-label={t('pairs.jump')} className="relative flex gap-1 overflow-x-auto [scrollbar-width:none]">
      {sections.map((letter) => (
        <button
          key={letter}
          type="button"
          aria-current={letter === current || undefined}
          onClick={() => {
            document.getElementById(`pairs-${letter}`)?.scrollIntoView()
            document.getElementById(`pairs-title-${letter}`)?.focus({ preventScroll: true })
          }}
          className="size-11 shrink-0 rounded-lg bg-surface font-mono text-sm font-bold -outline-offset-2 aria-[current=true]:bg-accent aria-[current=true]:text-on-accent"
        >
          {letter}
        </button>
      ))}
    </nav>
  )
}

/** After "Save and next" on a wide screen: the new pair in view, below the search, without moving the list if it is there already. */
function useShowNext(isLoaded: boolean, selected?: string) {
  const { state } = useLocation() as { state: { isNext?: boolean } | null }
  const isNext = state?.isNext
  useEffect(() => {
    if (isLoaded && isNext) document.getElementById(`pair-${selected}`)?.scrollIntoView({ block: 'nearest' })
  }, [isLoaded, isNext, selected])
}

/** With "Only empty" on, a pair that just got its word is gone: the next one is up. */
function findCell(pair: string) {
  const cells = [...document.querySelectorAll<HTMLElement>('[id^="pair-"]')]
  return document.getElementById(`pair-${pair}`) ?? cells.find(({ id }) => id >= `pair-${pair}`) ?? cells.at(-1) ?? null
}
