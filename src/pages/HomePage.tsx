import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { Toast } from '../components/Toast.tsx'
import { db } from '../data/db.ts'
import { downloadBackup, needsBackupReminder } from '../data/protect.ts'
import { ContinueCard } from '../learn/ContinueCard.tsx'
import { closeCard, reopenCard } from '../learn/path.ts'
import { useContinueCard } from '../learn/useContinueCard.ts'
import { countFilled, PAIRS_TO_FILL, usePairs } from '../pairs/pairs.ts'
import { formatDays } from '../review/format.ts'
import { countNotStarted, getProgress, getQueue, getStats, nextDay, readyCards } from '../review/schedule.ts'
import { NotStarted } from '../review/NotStarted.tsx'
import { useClock, useNow } from '../review/useNow.ts'
import { usePairCards } from '../review/usePairCards.ts'
import { Countdown } from '../review/Waiting.tsx'
import { deviceStore, useDeviceSettings, useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { useIsUnsaved, watchSaving } from '../shell/unsaved.ts'
import { useAccount } from '../sync/account.ts'
import { readPending } from '../sync/pendingLogin.ts'
import { SyncButton } from '../sync/SyncStatus.tsx'

function greeting() {
  const hour = new Date().getHours()
  return hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening'
}

const box = 'rounded-[20px] border border-border bg-surface px-4.5 py-4'

export function HomePage() {
  const { t } = useTranslation()
  const [{ setupDone }] = useDeviceSettings()
  const { email } = useAccount()
  // Someone who waits for a code, or for the data of their account, goes on with the login.
  if (!setupDone) return <Navigate to={email !== null || readPending() ? '/login' : '/welcome'} replace />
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
      <Boxes />
    </Page>
  )
}

/** What had the focus goes away. */
const focusTitle = () => document.querySelector<HTMLElement>('[data-page-title]')?.focus()

function Boxes() {
  const { t } = useTranslation()
  const card = useContinueCard()
  // Only on this screen, and only until it is left.
  const [closing, setClosing] = useState<'closed' | 'undone' | null>(null)
  // In the message itself, which would cover the top of the page.
  const isUndoUnsaved = useIsUnsaved('undo')
  const hasMessage = closing === 'closed' && card === null
  return (
    <>
      <Toast
        message={hasMessage ? t(isUndoUnsaved ? 'pairs.failed' : 'path.closed') : null}
        actionLabel={t('letters.undo')}
        onAction={() => {
          focusTitle()
          setClosing('undone')
          const work = reopenCard(db)
          watchSaving(work, { place: 'undo' })
          // The message comes back, to try again.
          work.catch(() => setClosing('closed'))
        }}
        dismissLabel={t('update.dismiss')}
        onDismiss={() => {
          focusTitle()
          setClosing(null)
        }}
        belowHeader
      />
      <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
        {/* The message stays, so it must not cover a box. */}
        {hasMessage && <div className="h-14 lg:col-span-2" />}
        <BackupReminder />
        {card && (
          <ContinueCard
            card={card}
            focusOnMount={closing === 'undone'}
            onClose={() => {
              focusTitle()
              setClosing('closed')
              watchSaving(closeCard(db))
            }}
          />
        )}
        {/* What they look like depends on the card, so nothing is shown before that is known. */}
        {card !== undefined && <PairReviews hasCard={card !== null} />}
        {card !== undefined && <PairProgress hasCard={card !== null} />}
      </div>
    </>
  )
}

function PairReviews({ hasCard }: { hasCard: boolean }) {
  const { t, i18n } = useTranslation()
  const data = usePairCards()
  const [now, tick] = useClock(data)
  if (!data) return null
  const { cards, reviews, settings } = data
  if (!cards.length) {
    return (
      <section aria-labelledby="reviews" className={`${box} flex flex-col gap-3`}>
        <h2 id="reviews" className="font-semibold">
          {t('home.pairs')}
        </h2>
        <p className="text-sm text-muted">{t('home.noWords')}</p>
        <Link to="/pairs" className={hasCard ? secondaryButton : primaryButton}>
          {t('home.addWords')}
        </Link>
      </section>
    )
  }
  const progress = getProgress(cards, reviews, settings.retention)
  const queue = getQueue(cards, progress, now, settings.newPerDay)
  const ready = readyCards(queue).length
  const countdown = { queue, progress, now, onTick: tick } as const
  const stats = getStats(progress, now)
  const upcoming = nextDay(cards, progress, now, settings.newPerDay)
  return (
    <section aria-labelledby="reviews" className={`${box} flex flex-col gap-3.5`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="reviews" className="font-semibold">
          {t('home.pairs')}
        </h2>
        <span className="text-[13px] text-muted">{t('home.today')}</span>
      </div>
      {ready > 0 ? (
        <>
          <dl className="flex gap-6">
            {[
              { name: t('home.due'), value: ready - queue.fresh.length, colour: 'text-accent-text' },
              { name: t('home.new'), value: queue.fresh.length, colour: '' },
            ].map(({ name, value, colour }) => (
              <div key={name} className="flex flex-col-reverse">
                <dt className="text-[13px] text-muted">{name}</dt>
                <dd className={`text-[32px] leading-10 font-bold ${colour}`}>{value}</dd>
              </div>
            ))}
          </dl>
          {queue.waiting.length > 0 && (
            <p className="-mt-2 text-sm text-muted">
              <Countdown {...countdown} isRest />
            </p>
          )}
          <Link to="/review" className={primaryButton}>
            {t('home.start')}
          </Link>
        </>
      ) : queue.waiting.length > 0 ? (
        <div>
          <p className="text-xl font-bold">{t('wait.done')}</p>
          <p className="text-sm text-muted">
            <Countdown {...countdown} />
          </p>
        </div>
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
        {stats.remembered !== null && ` · ${t('home.remembered', { percent: Math.round(100 * stats.remembered) })}`}
      </p>
      <NotStarted count={countNotStarted(cards, progress, queue)} perDay={settings.newPerDay} className="-my-3 text-[13px]" />
    </section>
  )
}

/** Without words it would only be a second thing to start with, next to the card. */
function PairProgress({ hasCard }: { hasCard: boolean }) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const pairs = usePairs()
  const data = usePairCards()
  if (!pairs || !data || (hasCard && !data.cards.length)) return null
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

/** Without an account the data is only on this device (#71). */
function BackupReminder() {
  const { t } = useTranslation()
  const [device] = useDeviceSettings()
  const { email, isKnown } = useAccount()
  const now = useNow()
  const [hasFailed, setFailed] = useState(false)
  // Until then a logged-in user would look like one without an account.
  if (!isKnown || !needsBackupReminder(device, email, now)) return null
  return (
    <section aria-labelledby="backup" className={`${box} flex flex-col gap-3 lg:col-span-2`}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="backup" className="pt-2.5 font-semibold">
          {t('backup.title')}
        </h2>
        <button
          type="button"
          aria-label={t('backup.later')}
          title={t('backup.later')}
          className="-mt-1 -mr-2.5 flex size-11 shrink-0 items-center justify-center rounded-chip text-muted"
          onClick={() => deviceStore.set((s) => ({ ...s, backupDismissedAt: Date.now() }))}
        >
          <Icon name="close" size={20} />
        </button>
      </div>
      <p className="-mt-2 text-sm text-muted">{t('backup.text')}</p>
      <button
        type="button"
        className={primaryButton}
        onClick={() => {
          setFailed(false)
          downloadBackup(db, deviceStore).catch(() => setFailed(true))
        }}
      >
        {t('backup.download')}
      </button>
      <p role="status" className="text-sm text-danger empty:hidden">
        {hasFailed && t('backup.failed')}
      </p>
      <Link to="/login" className="flex min-h-11 items-center justify-center text-sm text-accent-text">
        {t('backup.logIn')}
      </Link>
    </section>
  )
}
