import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation } from 'react-router'
import { chip, primaryButton, secondaryButton } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { FailsLink } from '../learn/FailsLink.tsx'
import { HoldCube } from '../settings/HoldCube.tsx'
import { withEvent } from '../settings/schema.ts'
import { useDeviceSettings } from '../settings/store.ts'
import { BackLink, Page } from '../shell/Page.tsx'
import { is3x3, SINGLE_EVENTS, type SingleEvent } from './events.ts'
import { BottomBar, MakingFailed, ScrambleActions } from './parts.tsx'
import { useCopy } from './useCopy.tsx'
import { useEventName } from './useEventName.ts'
import { useScrambles } from './useScrambles.ts'

const SIZES: Record<SingleEvent, string> = {
  '3bld': 'text-[22px]',
  '4bld': 'text-[17px]',
  '5bld': 'text-[15px]',
  corners: 'text-[22px]',
  edges: 'text-[22px]',
}

export function ScramblePage() {
  const [{ scramble }, setDevice] = useDeviceSettings()
  // Someone who goes back from MBLD wants another event.
  const { state } = useLocation() as { state: { choose?: boolean } | null }
  const isChoosing = state?.choose === true
  const isMbld = scramble.mbld
  useEffect(() => {
    if (isMbld && isChoosing) setDevice((s) => ({ ...s, scramble: { ...s.scramble, mbld: false } }))
  }, [isMbld, isChoosing, setDevice])

  if (isMbld && !isChoosing) return <Navigate to="/scramble/mbld" replace state={state} />
  return <SingleScramble event={scramble.event} />
}

function SingleScramble({ event }: { event: SingleEvent }) {
  const { t } = useTranslation()
  // Opened from the practice in the learning path.
  const { from, isPractice, isBefore = false } = (useLocation().state ?? {}) as { from?: string; isPractice?: boolean; isBefore?: boolean }
  return (
    <Page title={t('pages.scramble.title')} actions={<ScrambleActions isShown />}>
      <div className="-mb-8 flex min-h-[calc(100dvh-68px-var(--bottom-nav-height)-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col gap-3 lg:min-h-0">
        {from && isPractice && (
          // After MBLD or "When a solve fails" the practice is not the entry before this one.
          <BackLink to={from} inHistory={isBefore} className="-mt-2 -mb-1 flex min-h-11 items-center gap-1.5 self-start font-semibold text-accent-text">
            <Icon name="back" size={16} />
            {t('start.backToPractice')}
          </BackLink>
        )}
        <EventGrid event={event} origin={{ from, isPractice }} />
        <Scramble key={event} event={event} practice={isPractice ? from : undefined} />
      </div>
    </Page>
  )
}

const gridItem = `${chip} justify-center px-1.5! text-center`

function EventGrid({ event, origin }: { event: SingleEvent; origin: { from?: string; isPractice?: boolean } }) {
  const { t } = useTranslation()
  const nameOf = useEventName()
  const [, setDevice] = useDeviceSettings()
  return (
    <div className="grid grid-cols-3 gap-1.5">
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
  const text = useRef<HTMLParagraphElement>(null)
  // The old scramble goes away at once, so that nobody starts on it.
  const shown = progress || hasFailed ? null : current
  return (
    <>
      <div className="mt-2 flex min-h-60 grow flex-col gap-3 rounded-hero border border-border bg-surface px-5 py-5.5">
        <h2 aria-live="polite" className="text-xs font-semibold text-muted">
          {nameOf(event)}
          {shown && ` · #${shown.number}`}
        </h2>
        {shown && (
          <p ref={text} className={`font-mono leading-[1.55] font-medium [word-spacing:4px] ${SIZES[event]}`}>
            {shown.scrambles[0]}
          </p>
        )}
        {progress && (
          <p role="status" className="text-muted">
            {t('scramble.making')}
            {event === '4bld' && !current && <span className="mt-1 block text-[13px]">{t('scramble.makingFirst4x4')}</span>}
          </p>
        )}
        {hasFailed && <MakingFailed onRetry={() => makeNew(1)} />}
      </div>
      <HoldCube className="justify-center text-center" />
      <p className="text-center text-xs text-muted">{t('scramble.note')}</p>
      {practice && is3x3(event) && <FailsLink practice={practice} event={event} isOnScrambler className="-my-2 self-center" />}
      <BottomBar>
        <button
          type="button"
          disabled={!shown}
          onClick={() => shown && void copy(shown.scrambles[0], text)}
          className={`${secondaryButton} flex-1 disabled:text-muted`}
        >
          {t('scramble.copy')}
        </button>
        {/* Another tap while waiting would only make it take longer. */}
        <button type="button" onClick={() => !progress && makeNew(1)} className={`${primaryButton} flex-2`}>
          {t('scramble.new')}
        </button>
      </BottomBar>
      {toast}
    </>
  )
}
