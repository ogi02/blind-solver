import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation } from 'react-router'
import { chip, primaryButton, secondaryButton } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { FailsLink } from '../learn/FailsLink.tsx'
import { HoldCube } from '../settings/HoldCube.tsx'
import { withEvent } from '../settings/schema.ts'
import { useDeviceSettings } from '../settings/store.ts'
import { BackLink, Page } from '../shell/Page.tsx'
import { usePlaceState } from '../shell/usePlace.ts'
import { is3x3, SINGLE_EVENTS, type SingleEvent } from './events.ts'
import { BottomBar, MakingFailed, ScrambleActions } from './parts.tsx'
import { ScrambleText } from './ScrambleText.tsx'
import { useCopy } from './useCopy.tsx'
import { useEventName } from './useEventName.ts'
import { useFontReady } from './useFontReady.ts'
import { useScrambles } from './useScrambles.ts'

/** The smallest letters, in px. */
const SIZES: Record<SingleEvent, number> = { '3bld': 22, '4bld': 17, '5bld': 15, corners: 22, edges: 22 }

export function ScramblePage() {
  const [{ scramble }, setDevice] = useDeviceSettings()
  // Someone who goes back from MBLD wants another event.
  const { state } = useLocation() as { state: { choose?: boolean } | null }
  const [wasShown, setShown] = usePlaceState('choose', false)
  // Decided once, when the page is opened: another tab may be at MBLD.
  const [isMbld] = useState(scramble.mbld && !state?.choose && !wasShown)
  useEffect(() => {
    if (!isMbld && !wasShown) setShown(true)
  })
  useEffect(() => {
    if (!isMbld) setDevice((s) => (s.scramble.mbld ? { ...s, scramble: { ...s.scramble, mbld: false } } : s))
  }, [isMbld, setDevice])

  if (isMbld) return <Navigate to="/scramble/mbld" replace state={state} />
  return <SingleScramble event={scramble.event} />
}

function SingleScramble({ event }: { event: SingleEvent }) {
  const { t } = useTranslation()
  // Opened from the practice in the learning path.
  const { from, isPractice } = (useLocation().state ?? {}) as { from?: string; isPractice?: boolean }
  const toPractice = (className: string) =>
    from &&
    isPractice && (
      <BackLink to={from} className={`${className} min-h-11 items-center gap-1.5 font-semibold text-accent-text`}>
        <Icon name="back" size={16} />
        {t('start.backToPractice')}
      </BackLink>
    )
  return (
    // Sideways, the camera of the phone is next to the page.
    <div className="low:pr-[env(safe-area-inset-right)] low:pl-[env(safe-area-inset-left)]">
      <Page
        title={t('pages.scramble.title')}
        actions={
          <>
            {/* Sideways, the card needs the height. */}
            {toPractice('hidden low:flex')}
            <ScrambleActions isShown />
          </>
        }
      >
        <div className="-mb-8 flex min-h-[calc(100dvh-68px-var(--bottom-nav-height)-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col gap-3 lg:min-h-0 low:grid low:min-h-0 low:grid-cols-[minmax(0,1fr)_auto] low:pb-3">
          {toPractice('-mt-2 -mb-1 flex self-start low:hidden')}
          <EventGrid event={event} origin={{ from, isPractice }} />
          <Scramble key={event} event={event} practice={isPractice ? from : undefined} />
        </div>
      </Page>
    </div>
  )
}

const gridItem = `${chip} justify-center px-1.5! text-center`

function EventGrid({ event, origin }: { event: SingleEvent; origin: { from?: string; isPractice?: boolean } }) {
  const { t } = useTranslation()
  const nameOf = useEventName()
  const [, setDevice] = useDeviceSettings()
  return (
    <div className="grid grid-cols-3 gap-1.5 low:col-span-2 low:grid-cols-[repeat(6,auto)]">
      <div role="radiogroup" aria-label={t('scramble.event')} className="contents">
        {SINGLE_EVENTS.map((value) => (
          <label key={value} className={gridItem}>
            <input
              type="radio"
              name="event"
              checked={value === event}
              onChange={() => setDevice((s) => withEvent(s, value))}
              className="absolute inset-0 cursor-pointer appearance-none opacity-0"
            />
            {nameOf(value)}
          </label>
        ))}
      </div>
      <Link to="/scramble/mbld" state={origin} className={gridItem}>
        MBLD<span aria-hidden="true">&nbsp;→</span>
      </Link>
    </div>
  )
}

/** `practice`: the address of the one that the scrambler was opened from. */
function Scramble({ event, practice }: { event: SingleEvent; practice?: string }) {
  const { t } = useTranslation()
  const nameOf = useEventName()
  const { current, progress, hasFailed, makeNew } = useScrambles(event, 1)
  const { copy, toast } = useCopy()
  const isFontReady = useFontReady()
  const card = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLParagraphElement>(null)
  /** A card that a long scramble made higher stays so until the next one is there. */
  const [lastHeight, setLastHeight] = useState<number>()
  // The old scramble goes away at once, so that nobody starts on it.
  const shown = progress || hasFailed || !isFontReady ? null : current
  const makeNext = () => {
    if (progress) return
    setLastHeight(card.current?.getBoundingClientRect().height)
    makeNew(1)
  }
  return (
    <>
      {/* Sideways, it ends 12px above the navigation. */}
      <div
        ref={card}
        style={{ minHeight: progress ? lastHeight : undefined }}
        className="mt-2 flex min-h-60 grow flex-col gap-3 rounded-hero border border-border bg-surface px-5 py-5.5 low:row-start-2 low:mt-0 low:min-h-[calc(100svh-136px-var(--bottom-nav-height)-env(safe-area-inset-top)-env(safe-area-inset-bottom))] low:gap-1.5 low:py-3"
      >
        <h2 aria-live="polite" className="text-xs font-semibold text-muted">
          {nameOf(event)}
          {shown && ` · #${shown.number}`}
        </h2>
        {shown && <ScrambleText ref={text} scramble={shown.scrambles[0]} smallest={SIZES[event]} />}
        {progress && (
          <p role="status" className="text-muted">
            {t('scramble.making')}
            {event === '4bld' && !current && <span className="mt-1 block text-[13px]">{t('scramble.makingFirst4x4')}</span>}
          </p>
        )}
        {hasFailed && <MakingFailed onRetry={() => makeNew(1)} />}
      </div>
      <HoldCube className="justify-center text-center low:col-span-2" />
      <p className="text-center text-xs text-muted low:col-span-2">{t('scramble.note')}</p>
      {practice && is3x3(event) && <FailsLink practice={practice} event={event} isOnScrambler className="-my-2 self-center low:col-span-2 low:justify-self-center" />}
      <BottomBar className="low:col-start-2 low:row-start-2 low:bottom-[calc(12px+var(--bottom-nav-height)+env(safe-area-inset-bottom))] low:mx-0 low:flex-col low:self-end low:p-0">
        <button
          type="button"
          disabled={!shown}
          onClick={() => shown && void copy(shown.scrambles[0], text)}
          className={`${secondaryButton} flex-1 disabled:text-muted low:flex-none`}
        >
          {t('scramble.copy')}
        </button>
        {/* Another tap while waiting would only make it take longer. */}
        <button type="button" onClick={makeNext} className={`${primaryButton} flex-2 low:flex-none`}>
          {t('scramble.new')}
        </button>
      </BottomBar>
      {toast}
    </>
  )
}
