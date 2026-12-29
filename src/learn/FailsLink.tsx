// The ways to "When a solve fails", and from there to the scrambler.
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { secondaryButton } from '../components/controls.tsx'
import type { Event3x3 } from '../scramble/events.ts'
import { useScrambleSets } from '../scramble/history.ts'
import { withEvent } from '../settings/schema.ts'
import { useDeviceSettings } from '../settings/store.ts'
import { textLink } from './LettersLink.tsx'
import { FAILS } from './path.ts'
import { SCRAMBLER, useFailsState } from './useFailsState.ts'

type FailsLinkProps = {
  practice: string
  event: Event3x3
  /** The link is on the scrambler, not on the practice itself. */
  isOnScrambler?: boolean
  className?: string
}

/** For whoever ends a solve with wrong pieces. */
export function FailsLink({ practice, event, isOnScrambler, className = '' }: FailsLinkProps) {
  const { t } = useTranslation()
  const origin = isOnScrambler ? { from: SCRAMBLER, backState: { from: practice, isPractice: true } } : { from: practice }
  return (
    <Link to={FAILS} state={{ ...origin, isBefore: true, practice, event }} className={`${textLink} ${className}`}>
      {t('fails.link')}
    </Link>
  )
}

/** To try again, below the causes. */
export function FailsScrambler() {
  const { t } = useTranslation()
  const { event: practised, practice } = useFailsState()
  const [{ scramble }, setDevice] = useDeviceSettings()
  const event = practised ?? scramble.last3x3
  const hasScramble = useScrambleSets()?.some((set) => set.event === event)
  return (
    <div className="flex flex-col gap-1.5">
      <Link to={SCRAMBLER} state={practice ? { from: practice, isPractice: true } : null} onClick={() => setDevice((s) => withEvent(s, event))} className={secondaryButton}>
        {t('start.scrambler')}
      </Link>
      {hasScramble && <p className="text-center text-[13px] text-muted">{t('fails.lastScramble')}</p>}
    </div>
  )
}
