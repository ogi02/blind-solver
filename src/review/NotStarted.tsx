import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

/** How many new cards are left for later days, with the way to their number a day. */
export function NotStarted({ count, perDay, className }: { count: number; perDay: number; className: string }) {
  const { t } = useTranslation()
  if (!count) return null
  return (
    <Link to="/settings/cards" className={`flex min-h-11 items-center text-accent-text ${className}`}>
      {t('review.notStarted', { count, perDay })}
    </Link>
  )
}
