// Export everything to one JSON file, and read it back.
import { isFirstChoice, mergeActive, restoreDefaultMethods } from '../settings/firstMethods.ts'
import { isStorable, NEXT, type Database, type StoredRecord } from './db.ts'

const SCHEMA_VERSION = 1

type BackupRecord = Pick<StoredRecord, 'kind' | 'id' | 'data' | 'updatedAt'>
export type Backup = { app: 'blind-learner'; schemaVersion: number; exportedAt: string; records: BackupRecord[] }

export type BackupErrorCode = 'not-a-backup' | 'newer-version'

export class BackupError extends Error {
  readonly code: BackupErrorCode

  constructor(code: BackupErrorCode) {
    super(code)
    this.name = 'BackupError'
    this.code = code
  }
}

export async function createBackup(db: Database): Promise<Backup> {
  const records = await db.records.filter((record) => !record.deleted).toArray()
  return {
    app: 'blind-learner',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    records: records.map(({ kind, id, data, updatedAt }) => ({ kind, id, data, updatedAt })),
  }
}

function isRecord(value: unknown): value is BackupRecord {
  if (typeof value !== 'object' || value === null) return false
  const { kind, id, data, updatedAt } = value as Record<string, unknown>
  return (
    typeof kind === 'string' &&
    typeof id === 'string' &&
    data !== undefined &&
    data !== null &&
    isStorable(kind, id, data) &&
    Number.isSafeInteger(updatedAt)
  )
}

/** Throws a `BackupError` unless the whole file is valid: a half-restored backup would be worse than none. */
export function parseBackup(text: string): Backup {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new BackupError('not-a-backup')
  }
  const backup = value as Partial<Backup> | null
  if (backup?.app !== 'blind-learner' || !Number.isInteger(backup.schemaVersion)) throw new BackupError('not-a-backup')
  if (backup.schemaVersion! > SCHEMA_VERSION) throw new BackupError('newer-version')
  if (!Array.isArray(backup.records) || !backup.records.every(isRecord)) throw new BackupError('not-a-backup')
  return backup as Backup
}

/**
 * `merge` keeps the newer version of each record, also if that is a deletion made after the backup.
 * Methods without a date are the exception: see src/settings/firstMethods.ts.
 * `replace` makes the data exactly that of the backup, here and on the user's other devices.
 */
export function restoreBackup(db: Database, backup: Backup, mode: 'merge' | 'replace') {
  return db.transaction('rw', db.records, async () => {
    const existing = new Map((await db.records.toArray()).map((record) => [`${record.kind}/${record.id}`, record]))
    const now = Date.now()
    const changes: StoredRecord[] = []
    for (const { kind, id, data, updatedAt } of backup.records) {
      const key = `${kind}/${id}`
      const current = existing.get(key)
      const merged = mode === 'merge' && current && key === 'setting/active' ? mergeActive(current, { data, updatedAt }) : null
      existing.delete(key)
      if (mode === 'replace') {
        const later = Math.max(now, (current?.updatedAt ?? 0) + NEXT)
        changes.push({ kind, id, data, deleted: false, updatedAt: later, dirty: 1 })
      } else if (merged) {
        changes.push(merged)
      } else if (current && isFirstChoice(current)) {
        const later = Math.max(Math.min(updatedAt, now), current.updatedAt + 1)
        changes.push({ kind, id, data, deleted: false, updatedAt: later, dirty: 1 })
      } else if (!current || updatedAt > current.updatedAt) {
        changes.push({ kind, id, data, deleted: false, updatedAt: Math.min(updatedAt, now), dirty: 1 })
      }
    }
    if (mode === 'replace') {
      for (const record of existing.values()) {
        if (record.deleted) continue
        const later = Math.max(now, record.updatedAt + NEXT)
        changes.push({ ...record, data: null, deleted: true, updatedAt: later, dirty: 1 })
      }
    }
    await db.records.bulkPut(changes)
    const hasActive = backup.records.some(({ kind, id }) => kind === 'setting' && id === 'active')
    if (mode === 'merge' && backup.records.length && !hasActive) await restoreDefaultMethods(db)
    return changes.length
  })
}

/**
 * On a device without a finished setup. Merges, but if the backup has settings, they take the place of all
 * settings here, which come from an unfinished setup: a setting that the backup does not have was never changed.
 * Everything else that is already here stays. Returns whether the backup had settings.
 */
export function restoreOnFirstStart(db: Database, backup: Backup) {
  return db.transaction('rw', db.records, db.meta, async () => {
    const settings = backup.records.filter(({ kind }) => kind === 'setting')
    if (settings.length) {
      // `own`: the account was empty, so also those that are not dirty are from the unfinished setup.
      if ((await db.getMeta('lastSync')) === undefined && (await db.getMeta('firstStart')) !== 'own') {
        // Without a trace, so that nothing of them can win against an account later. Those that are not dirty
        // came from the account, in a first sync that was interrupted: between them and the backup the newer wins.
        await db.records.where('kind').equals('setting').and(({ dirty }) => dirty === 1).delete()
      } else {
        // The account has them already, so it has to hear of the change.
        const kept = new Set(settings.map(({ id }) => id))
        const others = (await db.list('setting')).filter(({ id }) => !kept.has(id))
        await db.remove('setting', others.map(({ id }) => id))
        await db.save('setting', settings)
      }
      // The settings are not those of the setup any more.
      await db.meta.delete('firstStart')
    }
    await restoreBackup(db, backup, 'merge')
    return settings.length > 0
  })
}
