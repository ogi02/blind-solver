import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { countFilled, PAIRS_TO_FILL, usePairs } from '../pairs/pairs.ts'
import { formatDays } from '../review/format.ts'
import { getProgress, getQueue, getStats, nextDay, queueLength } from '../review/schedule.ts'
import { useNow } from '../review/useNow.ts'
import { usePairCards } from '../review/usePairCards.ts'
import { useDeviceSettings, useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { SyncButton } from '../sync/SyncStatus.tsx'

function greeting() {
  const hour = new Date().getHours()
  return hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening'
}

const box = 'rounded-[20px] border border-border bg-surface px-4.5 py-4'

export function HomePage() {
  const { t } = useTranslation()
  const [{ setupDone }] = useDeviceSettings()
  if (!setupDone) return <Navigate to="/login" replace />
  return (
    <Page
      title={t(`home.${greeting()}`)}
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
      <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
        <PairReviews />
        <PairProgress />
      </div>
    </Page>
  )
}

function PairReviews() {
  const { t, i18n } = useTranslation()
  const data = usePairCards()
  const now = useNow()
  if (!data) return null
  const { cards, reviews, settings } = data
  if (!cards.length) {
    return (
      <section aria-labelledby="reviews" className={`${box} flex flex-col gap-3`}>
        <h2 id="reviews" className="font-semibold">
          {t('pages.pairs.title')}
        </h2>
        <p className="text-sm text-muted">{t('home.noWords')}</p>
        <Link to="/pairs" className={primaryButton}>
          {t('home.addWords')}
        </Link>
      </section>
    )
  }
  const progress = getProgress(cards, reviews, settings.retention)
  const queue = getQueue(cards, progress, now, settings.newPerDay)
  const stats = getStats(progress, now)
  const upcoming = nextDay(cards, progress, now, settings.newPerDay)
  return (
    <section aria-labelledby="reviews" className={`${box} flex flex-col gap-3.5`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="reviews" className="font-semibold">
          {t('pages.pairs.title')}
        </h2>
        <span className="text-[13px] text-muted">{t('home.today')}</span>
      </div>
      {queueLength(queue) > 0 ? (
        <>
          <dl className="flex gap-6">
            {[
              { name: t('home.due'), value: queue.due.length + queue.learning.length, colour: 'text-accent-text' },
              { name: t('home.new'), value: queue.fresh.length, colour: '' },
            ].map(({ name, value, colour }) => (
              <div key={name} className="flex flex-col-reverse">
                <dt className="text-[13px] text-muted">{name}</dt>
                <dd className={`text-[32px] leading-10 font-bold ${colour}`}>{value}</dd>
              </div>
            ))}
          </dl>
          <Link to="/review" className={primaryButton}>
            {t('home.start')}
          </Link>
        </>
      ) : (
        <div>
          <p className="text-xl font-bold">{t('review.done')}</p>
          {upcoming && (
            <p className="text-sm text-muted">
              {t('review.next', { when: formatDays(i18n.language, upcoming.days), count: upcoming.count })}
            </p>
          )}
        </div>
      )}
      <Link to="/drill" className={secondaryButton}>
        {t('review.drill')}
      </Link>
      <p className="text-[13px] text-muted">
        {t('home.learned', { count: stats.learned })}
        {stats.retention !== null && ` · ${t('home.retention', { percent: Math.round(100 * stats.retention) })}`}
      </p>
    </section>
  )
}

function PairProgress() {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const pairs = usePairs()
  if (!pairs) return null
  const filled = countFilled(letters, pairs)
  return (
    <Link to="/pairs" className={`${box} flex flex-col gap-2.5`}>
      <span className="flex justify-between gap-3">
        <span className="text-[15px] font-semibold">{t('home.filled')}</span>
        <span className="text-[13px] text-muted">{t('pairs.progress', { filled, total: PAIRS_TO_FILL })}</span>
      </span>
      <span aria-hidden="true" className="h-1.5 rounded-full bg-surface-2">
        <span className="block h-full rounded-full bg-easy" style={{ width: `${(100 * filled) / PAIRS_TO_FILL}%` }} />
      </span>
    </Link>
  )
}
