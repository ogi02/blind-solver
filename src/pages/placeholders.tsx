// Main sections until their own issues fill them.
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { primaryButton } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { useDeviceSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { SyncButton } from '../sync/SyncStatus.tsx'

function ComingSoon({ text }: { text: string }) {
  const { t } = useTranslation()
  return (
    <div className="rounded-card border border-dashed border-border px-4 py-8 text-center">
      <p className="font-semibold">{t('common.comingSoon')}</p>
      <p className="mt-1 text-[13px] text-muted">{text}</p>
    </div>
  )
}

export function HomePage() {
  const { t } = useTranslation()
  const [{ setupDone }] = useDeviceSettings()
  if (!setupDone) return <Navigate to="/login" replace />
  return (
    <Page
      title={t('pages.home.title')}
      actions={
        <div className="flex lg:hidden">
          <SyncButton />
          <Link
            to="/settings"
            aria-label={t('nav.settings')}
            className="flex size-11 items-center justify-center rounded-chip text-muted"
          >
            <Icon name="settings" />
          </Link>
        </div>
      }
    >
      <ComingSoon text={t('pages.home.text')} />
    </Page>
  )
}

export function SectionPage({ name }: { name: 'learn' | 'pairs' | 'train' | 'scramble' }) {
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
