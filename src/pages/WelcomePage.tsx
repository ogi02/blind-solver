import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { BackupError, parseBackup, restoreOnFirstStart, type BackupErrorCode } from '../data/backup.ts'
import { db } from '../data/db.ts'
import { deviceStore, useDeviceSettings } from '../settings/store.ts'
import { Illustration } from '../shell/Logo.tsx'
import { StorageNotice } from '../shell/Page.tsx'

/** So that "Back" on the next page goes back in the history, like the phone's button. */
const FROM_HERE = { from: '/welcome' }

/** Comes first on a device without a finished setup. Home sends people here: see `HomePage`. */
export function WelcomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [{ setupDone }] = useDeviceSettings()
  const file = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<BackupErrorCode | 'failed' | null>(null)
  const [isBusy, setBusy] = useState(false)

  const restore = async (chosen: File | undefined) => {
    if (!chosen || isBusy) return
    setBusy(true)
    try {
      const backup = parseBackup(await chosen.text())
      // Finished in another tab meanwhile: those settings are not from an unfinished setup, so they must stay.
      if (deviceStore.get().setupDone) return
      if (await restoreOnFirstStart(db, backup)) {
        deviceStore.set((s) => ({ ...s, setupDone: true }))
        void navigate('/', { replace: true })
      } else {
        void navigate('/setup', { state: { ...FROM_HERE, isRestored: true } })
      }
    } catch (failure) {
      setError(failure instanceof BackupError ? failure.code : 'failed')
    } finally {
      setBusy(false)
    }
  }

  if (setupDone) return <Navigate to="/" replace />
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[calc(48px+env(safe-area-inset-top))] pb-[calc(16px+env(safe-area-inset-bottom))]">
      <title>Blind Learner</title>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 pb-8 text-center">
        <Illustration size={128} />
        <h1 tabIndex={-1} className="text-[28px] leading-9 font-bold outline-none">
          Blind Learner
        </h1>
        <p>{t('welcome.what')}</p>
        <p className="text-muted">{t('welcome.app')}</p>
        <StorageNotice />
      </div>
      <div className="flex flex-col gap-2.5">
        <Link to="/setup" state={FROM_HERE} className={primaryButton}>
          {t('welcome.start')}
        </Link>
        <Link to="/login" state={FROM_HERE} className={secondaryButton}>
          {t('welcome.logIn')}
        </Link>
        <p role="alert" className="text-center text-sm text-danger empty:hidden">
          {error && t(`data.results.${error}`)}
        </p>
        <button
          type="button"
          aria-disabled={isBusy}
          className="min-h-11 self-center px-3 text-sm text-accent-text"
          onClick={() => {
            if (isBusy) return
            setError(null)
            file.current!.click()
          }}
        >
          {t(isBusy ? 'login.wait' : 'welcome.restore')}
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          aria-label={t('welcome.restore')}
          hidden
          onChange={(event) => {
            void restore(event.target.files?.[0])
            // So that choosing the same file again also counts.
            event.target.value = ''
          }}
        />
      </div>
    </main>
  )
}
