// The account and data parts of the settings page.
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { dangerButton, Dialog } from '../components/Dialog.tsx'
import { Icon } from '../components/Icon.tsx'
import { LinkRow, primaryButton, secondaryButton, Section } from '../components/controls.tsx'
import { BackupError, createBackup, parseBackup, restoreBackup, type Backup } from '../data/backup.ts'
import { db } from '../data/db.ts'
import { deviceStore, forgetUnsavedSettings } from '../settings/store.ts'
import { account, useAccount } from '../sync/account.ts'
import { SyncIcon } from '../sync/SyncStatus.tsx'

function LogoutDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { unsent } = useAccount()
  const [keep, setKeep] = useState(false)

  const logOut = async () => {
    if (!keep) deviceStore.set((s) => ({ ...s, setupDone: false }))
    if (!keep) forgetUnsavedSettings()
    await account.logOut(keep)
    if (keep) onClose()
    else void navigate('/login', { replace: true })
  }

  return (
    <Dialog title={t('logout.title')} onClose={onClose}>
      <p className="text-sm text-muted">{t('logout.text')}</p>
      {unsent > 0 && <p className="text-sm font-semibold text-danger">{t('logout.unsent', { count: unsent })}</p>}
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={keep}
          onChange={(event) => setKeep(event.target.checked)}
          className="size-5.5 accent-accent-strong"
        />
        {t('logout.keep')}
      </label>
      <div className="flex gap-2.5">
        <button type="button" className={`${secondaryButton} flex-1`} onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button type="button" className={`${dangerButton} flex-1`} onClick={() => void logOut()}>
          {t('account.logOut')}
        </button>
      </div>
    </Dialog>
  )
}

export function AccountSection() {
  const { t, i18n } = useTranslation()
  const { email, status, lastSync } = useAccount()
  const [isLoggingOut, setLoggingOut] = useState(false)

  if (email === null) {
    return (
      <Section title={t('account.title')}>
        <LinkRow to="/login" label={t('account.logIn')} hint={t('account.logInHint')} />
      </Section>
    )
  }
  const time = lastSync && new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(lastSync)
  return (
    <Section title={t('account.title')}>
      <div className="flex flex-wrap items-center gap-3 px-3.5 py-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-surface-2">
          <SyncIcon status={status} size={20} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold wrap-anywhere">{email}</span>
          <span role="status" className="text-xs leading-[17px] text-muted">
            {status === 'synced' && time ? t('account.syncedAt', { time }) : t(`sync.${status}`)}
          </span>
        </span>
        <button
          type="button"
          className="min-h-11 rounded-chip border border-border px-3 text-sm"
          onClick={() => {
            // Saves the latest changes first, so that logging out loses nothing.
            void account.run()
            setLoggingOut(true)
          }}
        >
          {t('account.logOut')}
        </button>
      </div>
      {status === 'expired' ? (
        <LinkRow to="/login" label={t('account.logInAgain')} />
      ) : (
        <ActionRow label={t('sync.now')} onClick={() => void account.run()} />
      )}
      {isLoggingOut && <LogoutDialog onClose={() => setLoggingOut(false)} />}
    </Section>
  )
}

function ActionRow({ label, value, onClick }: { label: string; value?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-13 w-full items-center gap-3 px-3.5 py-2 text-left -outline-offset-2">
      <span className="flex-1">{label}</span>
      <span className="flex items-center gap-1.5 text-sm text-muted">
        {value}
        <Icon name="forward" size={16} />
      </span>
    </button>
  )
}

type RestoreResult = 'restored' | 'failed' | 'needs-sync'

function RestoreDialog({ backup, onClose }: { backup: Backup; onClose: (result?: RestoreResult) => void }) {
  const { t, i18n } = useTranslation()
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const made = new Date(backup.exportedAt)
  const [isBusy, setBusy] = useState(false)

  // Closing the dialog while it waits for the sync has to stop the restore.
  const isOpen = useRef(true)
  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])

  const restore = async (): Promise<RestoreResult | undefined> => {
    // Records that this device has not heard of yet would survive the replacing.
    if (mode === 'replace' && account.get().email !== null) {
      await account.run()
      if (!isOpen.current) return undefined
      if (account.get().status !== 'synced') return 'needs-sync'
    }
    await restoreBackup(db, backup, mode)
    return 'restored'
  }
  const date = Number.isNaN(made.getTime()) ? '?' : new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(made)

  return (
    <Dialog title={t('data.restore')} onClose={() => onClose()}>
      <p className="text-sm text-muted">{t('data.contents', { date, count: backup.records.length })}</p>
      <div role="radiogroup" aria-label={t('data.restore')} className="flex flex-col">
        {(['merge', 'replace'] as const).map((value) => (
          <label key={value} className="flex min-h-11 items-start gap-3 py-2">
            <input
              type="radio"
              name="restore"
              checked={mode === value}
              onChange={() => setMode(value)}
              className="mt-0.5 size-5 shrink-0 accent-accent-strong"
            />
            <span>
              <span className="block font-medium">{t(`data.${value}`)}</span>
              <span className="block text-xs leading-[17px] text-muted">{t(`data.${value}Hint`)}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="flex gap-2.5">
        <button type="button" className={`${secondaryButton} flex-1`} onClick={() => onClose()}>
          {t('common.cancel')}
        </button>
        <button
          type="button"
          className={`${mode === 'replace' ? dangerButton : primaryButton} flex-1`}
          disabled={isBusy}
          onClick={() => {
            setBusy(true)
            restore().then(
              (result) => result && onClose(result),
              () => onClose('failed'),
            )
          }}
        >
          {t(isBusy ? 'login.wait' : mode === 'replace' ? 'data.doReplace' : 'data.doMerge')}
        </button>
      </div>
    </Dialog>
  )
}

async function downloadBackup() {
  const backup = await createBackup(db)
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `blind-learner-${backup.exportedAt.slice(0, 10)}.json`
  link.click()
  // Some browsers start reading only after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function DataSection() {
  const { t } = useTranslation()
  const file = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Backup | null>(null)
  const [result, setResult] = useState<RestoreResult | 'not-a-backup' | 'newer-version' | null>(null)

  const open = async (chosen: File | undefined) => {
    if (!chosen) return
    try {
      setBackup(parseBackup(await chosen.text()))
    } catch (error) {
      setResult(error instanceof BackupError ? error.code : 'failed')
    }
  }

  return (
    <div>
      <Section title={t('data.title')}>
        <ActionRow
          label={t('data.export')}
          value="JSON"
          onClick={() => {
            setResult(null)
            downloadBackup().catch(() => setResult('failed'))
          }}
        />
        <ActionRow
          label={t('data.restore')}
          value={t('data.chooseFile')}
          onClick={() => {
            setResult(null)
            file.current!.click()
          }}
        />
      </Section>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        aria-label={t('data.restore')}
        hidden
        onChange={(event) => {
          void open(event.target.files?.[0])
          // So that choosing the same file again also counts.
          event.target.value = ''
        }}
      />
      <p role="status" className={`mx-1 mt-1.5 text-sm ${result === 'restored' ? 'text-accent-text' : 'text-danger'}`}>
        {result && t(`data.results.${result}`)}
      </p>
      {backup && (
        <RestoreDialog
          backup={backup}
          onClose={(outcome) => {
            setBackup(null)
            setResult(outcome ?? null)
          }}
        />
      )}
    </div>
  )
}
