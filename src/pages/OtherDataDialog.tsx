import { liveQuery } from 'dexie'
import { useEffect, useEffectEvent, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { dangerButton, Dialog } from '../components/Dialog.tsx'
import { secondaryButton } from '../components/controls.tsx'
import { db } from '../data/db.ts'
import { downloadBackup } from '../data/protect.ts'
import { deviceStore } from '../settings/store.ts'
import { readOtherData, type OtherData } from '../sync/otherData.ts'

type OtherDataDialogProps = {
  /** The address to log in with. */
  email: string
  onCancel: () => void
  onContinue: (answer: string) => void
}

/** Asks before a login with another address removes the data on the device. */
export function OtherDataDialog({ email, onCancel, onContinue }: OtherDataDialogProps) {
  const { t } = useTranslation()
  const textId = useId()
  const [other, setOther] = useState<OtherData | null>(null)
  /** The data that is in the file. */
  const [downloaded, setDownloaded] = useState<string | null>(null)
  const [hasFailed, setFailed] = useState(false)

  // Follows changes from other tabs, so that the answer is about what is shown.
  const show = useEffectEvent((found: OtherData | null) => (found ? setOther(found) : onCancel()))
  useEffect(() => {
    const subscription = liveQuery(() => readOtherData(db, email)).subscribe({ next: (found) => show(found), error: () => show(null) })
    return () => subscription.unsubscribe()
  }, [email])

  if (!other) return null
  const { owner, unsent, hasSaved, answer } = other
  const download = () => {
    setFailed(false)
    setDownloaded(null)
    downloadBackup(db, deviceStore).then(
      () => setDownloaded(answer),
      () => setFailed(true),
    )
  }
  return (
    <Dialog title={t('login.title')} describedBy={textId} onClose={onCancel}>
      <div className="flex flex-col text-sm wrap-anywhere">
        <div id={textId} className="flex flex-col gap-2">
          <p>{owner ? t('otherData.text', { owner }) : t('otherData.textUnknown')}</p>
          {unsent > 0 ? (
            <p>
              <strong className="font-semibold text-danger">{t('otherData.lost', { count: unsent })}</strong>
              {hasSaved && ` ${t('otherData.rest')}`}
            </p>
          ) : (
            <p>{t('otherData.saved')}</p>
          )}
        </div>
        <p role="status" className={`not-empty:mt-3.5 ${hasFailed ? 'text-danger' : ''}`}>
          {hasFailed
            ? t('backup.failed')
            : downloaded === answer &&
              (owner ? t('otherData.restore', { owner, merge: t('data.merge') }) : t('otherData.restoreUnknown', { merge: t('data.merge') }))}
        </p>
      </div>
      <button type="button" className={secondaryButton} onClick={download}>
        {t('backup.download')}
      </button>
      <div className="flex flex-col gap-3.5 md:flex-row md:gap-2.5">
        <button type="button" className={`${secondaryButton} md:flex-1`} onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button type="button" className={`${dangerButton} md:flex-1`} onClick={() => onContinue(answer)}>
          {t('otherData.continue')}
        </button>
      </div>
    </Dialog>
  )
}
