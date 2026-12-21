// Main sections until their own issues fill them.
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { primaryButton } from '../components/controls.tsx'
import { Page } from '../shell/Page.tsx'

function ComingSoon({ text }: { text: string }) {
  const { t } = useTranslation()
  return (
    <div className="rounded-card border border-dashed border-border px-4 py-8 text-center">
      <p className="font-semibold">{t('common.comingSoon')}</p>
      <p className="mt-1 text-[13px] text-muted">{text}</p>
    </div>
  )
}

export function SectionPage({ name }: { name: 'learn' | 'train' | 'scramble' }) {
  const { t } = useTranslation()
  return (
    <Page title={t(`pages.${name}.title`)}>
      <ComingSoon text={t(`pages.${name}.text`)} />
    </Page>
  )
}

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
