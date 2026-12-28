import { useTranslation } from 'react-i18next'
import { Icon } from './Icon.tsx'

/** A link to another website, which says so. */
export function ExternalLink({ to, children }: { to: string; children: string }) {
  const { t } = useTranslation()
  return (
    <a href={to} className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent-text">
      {children}
      <Icon name="external" size={16} />
      <span className="sr-only">{t('learn.external')}</span>
    </a>
  )
}
