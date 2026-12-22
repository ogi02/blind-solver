// Pages for addresses that lead nowhere.
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { primaryButton } from '../components/controls.tsx'
import { Page } from '../shell/Page.tsx'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <Page title={t('common.notFoundTitle')}>
      <p className="text-muted">{t('common.notFoundText')}</p>
      <Link to="/" className={`${primaryButton} self-start`}>
        {t('common.goHome')}
      </Link>
    </Page>
  )
}
