// Pages for addresses that lead nowhere.
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { primaryButton } from '../components/controls.tsx'
import { Illustration } from '../shell/Logo.tsx'
import { Page } from '../shell/Page.tsx'

/** `withLogo` only for an unknown address, not for a missing case, lesson or set. */
export function NotFoundPage({ withLogo = false }: { withLogo?: boolean }) {
  const { t } = useTranslation()
  return (
    <Page title={t('common.notFoundTitle')}>
      {withLogo && <Illustration size={48} />}
      <p className="text-muted">{t('common.notFoundText')}</p>
      <Link to="/" className={`${primaryButton} self-start`}>
        {t('common.goHome')}
      </Link>
    </Page>
  )
}
