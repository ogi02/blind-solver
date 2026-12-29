// The local database. Everything the user saves is a record; the app works on this copy,
// and src/sync exchanges it with the account.
import Dexie, { type EntityTable, type Table } from 'dexie'

/** `setting`: one per key. Others are added by the features that own them. */
export type RecordKind = 'setting' | 'pair' | 'alg' | 'reviewLog' | 'lesson' | OldRecordKind
/** The user's lists of algs, which nothing reads since #99. They stay stored, synced and in backups. */
type OldRecordKind = 'algList'

export type StoredRecord = {
  kind: string
  /** Natural key, such as the pair "AB", so that two devices mean the same record. */
  id: string
  /** `null` once deleted. */
  data: unknown
  deleted: boolean
  /** When the user made the change, in milliseconds. */
  updatedAt: number
  /** 1 while the account does not have this change yet. A number, because IndexedDB cannot index booleans. */
  dirty: 0 | 1
}

/**
 * `firstStart`: the login came before the setup was finished. `undecided` until the first sync knows whether
 * the account is empty; if it is, `own`: the settings are those of the unfinished setup.
 */
type Meta = { key: 'owner' | 'email' | 'cursor' | 'lastSync' | 'loggedOut' | 'firstStart'; value: unknown }

/** Below the account's limit of 20 000, because Postgres stores JSON with extra spaces. */
const MAX_DATA_BYTES = 10_000

/**
 * How much later a save is dated than what it replaces, at least. The dates between them are for `undoChange`, which must
 * lose, also when several changes of one record are undone one after the other.
 */
export const NEXT = 10

/** Whether the account's database accepts this. One record that it refuses would block the whole sync. */
export function isStorable(kind: string, id: string, data: unknown): boolean {
  const text = JSON.stringify([id, data])
  return (
    /^[a-zA-Z]{1,32}$/.test(kind) &&
    id.length >= 1 &&
    id.length <= 200 &&
    new TextEncoder().encode(text).length <= MAX_DATA_BYTES &&
    // Postgres cannot store the character 0 or half of a surrogate pair.
    !/(?<!\\)(\\\\)*\\u(0000|d[89a-f])/i.test(text)
  )
}

export class Database extends Dexie {
  records!: Table<StoredRecord, [string, string]>
  meta!: EntityTable<Meta, 'key'>

  constructor(name = 'blind-learner') {
    super(name)
    this.version(1).stores({ records: '[kind+id], kind, dirty', meta: 'key' })
  }

  async getMeta<T>(key: Meta['key']): Promise<T | undefined> {
    return (await this.meta.get(key))?.value as T | undefined
  }

  setMeta(key: Meta['key'], value: unknown) {
    return this.meta.put({ key, value })
  }

  /** Creates or replaces records. */
  save(kind: RecordKind, entries: readonly { id: string; data: unknown }[]) {
    return this.change(kind, entries.map((entry) => ({ ...entry, deleted: false })))
  }

  /**
   * Like `save`, but only just newer than what it replaces instead of dated now, so that it loses
   * against a choice made earlier elsewhere: see src/settings/firstMethods.ts.
   */
  saveFirst(kind: RecordKind, entries: readonly { id: string; data: unknown }[]) {
    return this.change(kind, entries.map((entry) => ({ ...entry, deleted: false })), 0, 1)
  }

  /** Creates records that lose against any other version, such as the one in the account. */
  async fill(kind: RecordKind, entries: readonly { id: string; data: unknown }[]) {
    const valid = entries.filter(({ id, data }) => isStorable(kind, id, data))
    await this.transaction('rw', this.records, async () => {
      const existing = await this.records.bulkGet(valid.map(({ id }) => [kind, id]))
      const missing = valid.filter((_, i) => !existing[i])
      await this.records.bulkPut(missing.map(({ id, data }) => ({ kind, id, data, deleted: false, updatedAt: 1, dirty: 1 })))
    })
  }

  /** Marks records as deleted, so that other devices delete them too. */
  remove(kind: RecordKind, ids: readonly string[]) {
    return this.change(kind, ids.map((id) => ({ id, data: null, deleted: true })))
  }

  private async change(kind: RecordKind, entries: readonly { id: string; data: unknown; deleted: boolean }[], now = Date.now(), next = NEXT) {
    const refused = entries.find(({ id, data }) => !isStorable(kind, id, data))
    if (refused) throw new RangeError(`Cannot store ${kind} ${refused.id}`)
    return this.transaction('rw', this.records, async () => {
      const existing = await this.records.bulkGet(entries.map(({ id }) => [kind, id]))
      await this.records.bulkPut(
        entries.map((entry, i) => ({
          ...entry,
          kind,
          // Later than what it replaces, even if this device's clock is behind.
          updatedAt: Math.max(now, (existing[i]?.updatedAt ?? 0) + next),
          dirty: 1,
        })),
      )
    })
  }

  /** All records of a kind that are not deleted. */
  async list(kind: RecordKind): Promise<StoredRecord[]> {
    return (await this.records.where('kind').equals(kind).toArray()).filter((record) => !record.deleted)
  }

  /** Removes everything from this device only. */
  wipe() {
    return this.transaction('rw', this.records, this.meta, async () => {
      await this.records.clear()
      await this.meta.clear()
    })
  }
}

export const db = new Database()
