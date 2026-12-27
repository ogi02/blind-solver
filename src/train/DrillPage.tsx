// A drill: a letter, its moves on the cube, the next letter. Nothing is graded or saved (#99).
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { primaryButton } from '../components/controls.tsx'
import { stickerName } from '../cube'
import { Alg } from '../learn/Blocks.tsx'
import { findCaseSet, useCaseSet, useOverrides, type CaseSet } from '../methods/cases.ts'
import { LoadingCases } from '../methods/LoadingCases.tsx'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { bigButton, FlashCard, PairText, SessionFrame } from '../review/Session.tsx'
import { useTapGuard } from '../review/useTapGuard.ts'
import { useUserSettings } from '../settings/store.ts'
import { StorageNotice } from '../shell/Page.tsx'
import { Shell } from '../shell/Shell.tsx'
import { choicePath, drillPath, readChoice } from './address.ts'
import { chooseCases, newRound, trainCases, type TrainCase } from './deck.ts'
import { useCaseName, useSetName } from './names.ts'

/** The addresses of the sessions, specials and lists that the trainer had before #99. */
export function OldAddress({ method }: { method?: string }) {
  const params = useParams()
  const [search] = useSearchParams()
  const set = findCaseSet(params.type ?? '', method ?? params.method ?? '')
  return set ? <Navigate to={drillPath(set, readChoice(search))} replace /> : <Shell><NotFoundPage /></Shell>
}

export function DrillPage({ method }: { method?: string }) {
  const { t } = useTranslation()
  const params = useParams()
  const [search] = useSearchParams()
  const type = params.type ?? ''
  const id = method ?? params.method ?? ''
  const found = findCaseSet(type, id)
  const set = useCaseSet(type, id)
  const overrides = useOverrides()
  const setName = useSetName()
  const { first, second } = readChoice(search)
  const cases = useMemo(() => (set && overrides ? chooseCases(trainCases(set, overrides), { first, second }) : null), [set, overrides, first, second])
  // Not a drill, so with the navigation.
  if (!found) return <Shell><NotFoundPage /></Shell>
  const isBig = found.type === 'wing' || found.type === 'xcenter'
  return (
    <SessionFrame
      title={setName(found)}
      closeTo={cases?.length === 0 ? choicePath(found, { first: '', second: '' }) : found.byPair ? choicePath(found, { first, second }) : '/train'}
      tags={isBig ? [t('pieceGroups.big')] : []}
    >
      <StorageNotice />
      {!cases ? (
        <LoadingCases set={found} />
      ) : cases.length === 0 ? (
        <>
          <p className="py-3 text-center text-muted">{t('train.none')}</p>
          <Link to={choicePath(found, { first: '', second: '' })} className={primaryButton}>
            {t('train.chooseOther')}
          </Link>
        </>
      ) : (
        <Drill key={`${found.id} ${first} ${second}`} set={found} cases={cases} />
      )}
    </SessionFrame>
  )
}

function Drill({ set, cases }: { set: CaseSet; cases: readonly TrainCase[] }) {
  const [{ round, index, turn }, setPlace] = useState(() => ({ round: newRound(cases.map(({ key }) => key)), index: 0, turn: 0 }))
  const next = () =>
    setPlace((place) =>
      place.index + 1 < place.round.length
        ? { ...place, index: place.index + 1, turn: place.turn + 1 }
        : { round: newRound(place.round, place.round[place.index]), index: 0, turn: place.turn + 1 },
    )
  // Looked up every time: an own alg can arrive from another device.
  return <Turn key={turn} set={set} item={cases.find(({ key }) => key === round[index])!} onNext={next} />
}

const isOnControl = (event: KeyboardEvent) => event.target instanceof Element && event.target.closest('button, a') !== null

/** One case. Space, Enter or the right arrow is Next, the down arrow shows the alg. */
function Turn({ set, item, onNext }: { set: CaseSet; item: TrainCase; onNext: () => void }) {
  const { t } = useTranslation()
  const [isRevealed, setRevealed] = useState(false)
  const [{ showPositions }] = useUserSettings()
  const { name, tag, note } = useCaseName()(set, item)
  const positions = showPositions && item.letters ? [...item.letters].map((letter) => stickerName(set.size, set.type, letter)).join(' → ') : ''
  const nextButton = useRef<HTMLButtonElement>(null)
  const question = useId()
  // Also when Next takes the place of the other button.
  const guard = useTapGuard(isRevealed)

  // So that the keyboard works at once, and screen readers read the case.
  useEffect(() => nextButton.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const isPress = event.key === ' ' || event.key === 'Enter'
      if (event.repeat) {
        // A key that is held down must not run through the cases.
        if (isPress) event.preventDefault()
      } else if (event.key === 'ArrowRight' || (isPress && !isOnControl(event))) {
        event.preventDefault()
        onNext()
      } else if (event.key === 'ArrowDown' && !isRevealed) {
        event.preventDefault()
        setRevealed(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isRevealed, onNext])

  return (
    <>
      <FlashCard
        isRevealed={isRevealed}
        onReveal={() => setRevealed(true)}
        prompt={
          <div className="flex flex-col items-center gap-3">
            {tag && <span className="rounded-full bg-accent px-3.5 py-1 text-base font-semibold text-on-accent">{tag}</span>}
            {item.letters ? <PairText>{name}</PairText> : <span className={`font-semibold text-balance ${set.closingTarget ? 'text-2xl' : 'text-4xl'}`}>{name}</span>}
            {note && <span className="text-[17px] text-balance">{note}</span>}
            {positions && <span className="font-mono text-sm text-muted">{positions}</span>}
          </div>
        }
        answer={isRevealed ? <AlgAnswer set={set} item={item} /> : <span className="text-[15px] text-muted">{t('train.tap')}</span>}
      />
      <p className="hidden text-center text-[13px] text-muted pointer-fine:block">{t('train.keys')}</p>
      <div className="flex gap-2.5 *:flex-1">
        {!isRevealed && (
          <button type="button" onClick={guard(() => setRevealed(true))} className={bigButton}>
            {t('train.show')}
          </button>
        )}
        <button ref={nextButton} type="button" aria-describedby={question} onClick={guard(onNext)} className={`${primaryButton} min-h-16`}>
          {t('train.next')}
        </button>
      </div>
      <span id={question} hidden>
        {[tag, name, note, positions].filter(Boolean).join(', ')}
      </span>
    </>
  )
}

function AlgAnswer({ set, item }: { set: CaseSet; item: TrainCase }) {
  const { t } = useTranslation()
  const { swap } = set
  const { alg, isBackwards, isOwn, moves } = item
  const text = isBackwards ? moves : alg.text
  return (
    <>
      <span className="text-[26px] leading-9 font-bold text-accent-text">{text ? <Alg size={set.size}>{text}</Alg> : t('learn.noSetup')}</span>
      {isBackwards && <span className="text-[13px] text-muted">{t('train.backwards')}</span>}
      {!isBackwards && alg.isSetup && swap && (
        <span className="text-[13px] text-muted">{t(swap.isInterchange ? 'learn.insertHint' : 'learn.setupHint', { name: swap.name })}</span>
      )}
      {!isBackwards && moves !== alg.text && (
        <span className="text-sm text-muted">
          <Alg size={set.size}>{moves}</Alg>
        </span>
      )}
      {isOwn && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-accent-text">{t('learn.custom')}</span>}
    </>
  )
}
