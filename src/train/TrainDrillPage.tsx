// A drill: a letter, its moves on the cube, the next letter. Nothing is graded or saved (#99).
import { useEffect, useId, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { primaryButton } from '../components/controls.tsx'
import { useKeys } from '../components/keys.ts'
import { useTapGuard } from '../components/useTapGuard.ts'
import { useScreenOn } from '../components/useWakeLock.ts'
import { stickerName } from '../cube'
import { Alg } from '../learn/Blocks.tsx'
import { findCaseSet, useCaseSet, useOverrides, type CaseSet } from '../methods/cases.ts'
import { LoadingCases } from '../methods/LoadingCases.tsx'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { bigButton, FlashCard, KeysLine, PairText, SessionFrame } from '../review/Session.tsx'
import { useUserSettings } from '../settings/store.ts'
import { StorageNotice } from '../shell/Page.tsx'
import { Shell } from '../shell/Shell.tsx'
import { choicePath, drillPath, readChoice } from './address.ts'
import { chooseCases, EVERYTHING, goBack, goNext, hasTargetChoice, openAlg, startWalk, trainCases, type TargetChoice, type TrainCase } from './deck.ts'
import { useCaseName, useSetName } from './names.ts'

/** The addresses of the sessions, specials and lists that the trainer had before #99. */
export function OldAddress({ method }: { method?: string }) {
  const params = useParams()
  const [search] = useSearchParams()
  const set = findCaseSet(params.type ?? '', method ?? params.method ?? '')
  return set ? <Navigate to={drillPath(set, readChoice(set, search))} replace /> : <Shell><NotFoundPage /></Shell>
}

export function TrainDrillPage({ method }: { method?: string }) {
  const params = useParams()
  const found = findCaseSet(params.type ?? '', method ?? params.method ?? '')
  // Not a drill, so with the navigation.
  return found ? <DrillOf found={found} /> : <Shell><NotFoundPage /></Shell>
}

function DrillOf({ found }: { found: CaseSet }) {
  const { t } = useTranslation()
  const [search] = useSearchParams()
  const set = useCaseSet(found.type, found.method)
  const overrides = useOverrides(found)
  const setName = useSetName()
  const cases = useMemo(() => (set && overrides ? chooseCases(trainCases(set, overrides), readChoice(set, search)) : null), [set, overrides, search])
  const choice = readChoice(found, search)
  const isBig = found.type === 'wing' || found.type === 'xcenter'
  return (
    <SessionFrame
      title={setName(found)}
      closeTo={cases?.length === 0 ? choicePath(found, EVERYTHING) : found.byPair || hasTargetChoice(found) ? choicePath(found, choice) : '/train'}
      tags={isBig ? [t('pieceGroups.big')] : []}
    >
      <StorageNotice />
      {!cases ? (
        <LoadingCases set={found} />
      ) : cases.length === 0 ? (
        <>
          <p className="py-3 text-center text-muted">{t('train.none')}</p>
          <Link to={choicePath(found, EVERYTHING)} className={primaryButton}>
            {t('train.chooseOther')}
          </Link>
        </>
      ) : (
        <Drill key={`${found.id} ${choice.first} ${choice.second} ${choice.target}`} set={found} cases={cases} target={choice.target} />
      )}
    </SessionFrame>
  )
}

function Drill({ set, cases, target }: { set: CaseSet; cases: readonly TrainCase[]; target: TargetChoice }) {
  useScreenOn()
  const keys = cases.map(({ key }) => key)
  const [walk, setWalk] = useState(() => startWalk(keys))
  const [focused, setFocused] = useState<Focused>('next')
  const { order, at, opened } = walk
  return (
    <Turn
      key={at}
      set={set}
      // Looked up every time: an own alg can arrive from another device.
      item={cases.find(({ key }) => key === order[at])!}
      target={target}
      isRevealed={opened.has(at)}
      onReveal={() => setWalk(openAlg)}
      focused={focused}
      onNext={() => {
        setFocused('next')
        setWalk((old) => goNext(old, keys))
      }}
      onBack={
        at > 0
          ? (focusNow) => {
              setFocused(focusNow)
              setWalk(goBack)
            }
          : undefined
      }
    />
  )
}

/** The button with the focus: "Next", unless "Back" is used with the keyboard. */
type Focused = 'next' | 'back'
type TurnProps = {
  set: CaseSet
  item: TrainCase
  target: TargetChoice
  isRevealed: boolean
  onReveal: () => void
  /** At the start. */
  focused: Focused
  onNext: () => void
  /** Not on the first case. */
  onBack?: (focused: Focused) => void
}

/** One case. */
function Turn({ set, item, target, isRevealed, onReveal, focused, onNext, onBack }: TurnProps) {
  const { t } = useTranslation()
  const [{ showPositions }] = useUserSettings()
  const { name, tag, note } = useCaseName()(set, item, target)
  const positions = showPositions && item.letters ? [...item.letters].map((letter) => stickerName(set.size, set.type, letter)).join(' → ') : ''
  const nextButton = useRef<HTMLButtonElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const question = useId()
  // Also when Next takes the place of the other button.
  const guard = useTapGuard(isRevealed)

  // So that the keyboard works at once, and screen readers read the case.
  const start = useRef(focused)
  useEffect(() => (start.current === 'back' ? backButton : nextButton).current?.focus({ preventScroll: true }), [])
  useKeys({
    next: onNext,
    main: onNext,
    back: onBack && (() => onBack(document.activeElement === backButton.current ? 'back' : 'next')),
    show: isRevealed ? undefined : onReveal,
  })
  const back = (event: MouseEvent) => {
    const isKeyboard = event.detail === 0
    // After a click, Space is "Next" again.
    if (!isKeyboard) nextButton.current?.focus({ preventScroll: true })
    if (onBack) guard(() => onBack(isKeyboard ? 'back' : 'next'))(event)
  }

  return (
    <>
      <FlashCard
        isRevealed={isRevealed}
        onReveal={onReveal}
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
      <KeysLine>{t('train.keys')}</KeysLine>
      <div className="-mt-3 flex flex-col">
        <button
          ref={backButton}
          type="button"
          aria-disabled={!onBack}
          aria-describedby={question}
          onClick={back}
          className={`min-h-11 self-start rounded-chip pr-4 text-sm font-semibold ${onBack ? 'text-accent-text' : 'cursor-default text-muted'}`}
        >
          {t('train.back')}
        </button>
        <div className="flex gap-2.5 *:flex-1">
          {!isRevealed && (
            <button type="button" onClick={guard(onReveal)} className={bigButton}>
              {t('train.show')}
            </button>
          )}
          <button ref={nextButton} type="button" aria-describedby={question} onClick={guard(onNext)} className={`${primaryButton} min-h-16`}>
            {t('train.next')}
          </button>
        </div>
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
