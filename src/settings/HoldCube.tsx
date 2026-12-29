// How to hold the cube, and the way to change it.
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { textLink } from '../learn/LettersLink.tsx'
import { useHoldText } from '../picture/colours.ts'
import { useOrigin } from '../shell/origin.ts'

/** To the setting, which leads back to where it was opened. */
export function OrientationLink({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const { pathname, search } = useLocation()
  const { isInSetup } = useOrigin()
  return (
    <Link to="/settings/orientation" state={{ from: pathname + search, isInSetup }} className={`${textLink} ${className}`}>
      {t('orientation.differently')}
    </Link>
  )
}

/** Next to a scramble. */
export function HoldCube({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-3 text-[13px] text-muted ${className}`}>
      <p>{useHoldText()}</p>
      <OrientationLink />
    </div>
  )
}
