// Keeps the data of people without an account safer: persistent storage, and a reminder to back up (#71).
// On iOS, Safari and the home-screen app have separate storage, so each does this on its own.
import { liveQuery } from 'dexie'
import type { DeviceSettings } from '../settings/schema.ts'
import type { Store } from '../settings/store.ts'
import { createBackup } from './backup.ts'
import type { Database, RecordKind, StoredRecord } from './db.ts'
import { download } from './download.ts'

/** What would hurt to lose. Settings and lesson progress are quickly redone. */
export const REAL_DATA: readonly RecordKind[] = ['pair', 'alg', 'reviewLog']
export const REMIND_MS = 30 * 86_400_000

/** Grades of algs, from the trainer before #99. Nothing uses them any more. */
const isOldAlgReview = ({ kind, id }: StoredRecord) => kind === 'reviewLog' && /^(alg|drill)\//.test(id)

export const hasRealData = async (db: Database) =>
  (await db.records.where('kind').anyOf(REAL_DATA).filter((record) => !record.deleted && !isOldAlgReview(record)).first()) !== undefined

/** Asks the browser not to clear the database when space runs low. Firefox may ask the user. Never throws. */
export async function persistStorage(storage: StorageManager | undefined) {
  try {
    if (!storage?.persist || (await storage.persisted?.())) return
    await storage.persist()
  } catch {
    // Refused, such as in some private windows: the data is as safe as before.
  }
}

/**
 * Notes when real data first appears, saved here or from the account, and forgets it when there is none
 * any more. The first time, also asks for persistent storage, once per device. Returns a cleanup function.
 */
export function watchRealData(db: Database, device: Store<DeviceSettings>, storage: StorageManager | undefined) {
  const subscription = liveQuery(() => hasRealData(db)).subscribe({
    next(found) {
      const { dataSince, persistAsked } = device.get()
      // All of it was deleted, wiped at logout or replaced by a backup: nothing to remind about.
      // The attempt at persistent storage still counts.
      if (!found) {
        if (dataSince !== null) device.set((s) => ({ ...s, dataSince: null }))
        return
      }
      if (dataSince !== null && persistAsked) return
      device.set((s) => ({ ...s, dataSince: s.dataSince ?? Date.now(), persistAsked: true }))
      if (!persistAsked) void persistStorage(storage)
    },
    error: () => {},
  })
  return () => subscription.unsubscribe()
}

/** 30 days after the later of the first real data, the last backup and the last "later". `null` without real data. */
export function backupDueAt({ dataSince, lastExportAt, backupDismissedAt }: DeviceSettings): number | null {
  return dataSince === null ? null : Math.max(dataSince, lastExportAt ?? 0, backupDismissedAt ?? 0) + REMIND_MS
}

/** Only without an account: an expired login still has the data in the account. */
export function needsBackupReminder(device: DeviceSettings, email: string | null, now: number) {
  const dueAt = backupDueAt(device)
  return email === null && dueAt !== null && now >= dueAt
}

/** The full JSON backup. Restarts the reminder's 30 days. */
export async function downloadBackup(db: Database, device: Store<DeviceSettings>) {
  const backup = await createBackup(db)
  download(JSON.stringify(backup, null, 1), 'application/json', `blind-learner-${backup.exportedAt.slice(0, 10)}.json`)
  device.set((s) => ({ ...s, lastExportAt: Date.now() }))
}
