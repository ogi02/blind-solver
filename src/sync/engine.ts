// Exchanges the local records with the account. Knows nothing about Supabase or the UI.
import type { Database, StoredRecord } from '../data/db.ts'
import { decideFirstStart, yieldToAccount } from '../settings/firstMethods.ts'
import { readOtherData, UnansweredError } from './otherData.ts'

export type Change = Omit<StoredRecord, 'dirty'>
export type RemoteRecord = Change & { rev: number }

export type Remote = {
  /** Saves up to `PUSH_SIZE` changes. The account keeps the newest version of each record. */
  push: (changes: Change[]) => Promise<void>
  /** Records with a rev above `after`, lowest first. */
  pull: (after: number, limit: number) => Promise<RemoteRecord[]>
}

const PUSH_SIZE = 200
const PULL_SIZE = 500
/** The account forgets deletions after 90 days; a day is left as margin. */
const FULL_SYNC_AFTER_MS = 89 * 86_400_000

/** The device was logged out or changed account while syncing. */
export class OwnerChangedError extends Error {}

/**
 * Ties the local data to the account before the first sync. Data that never had an account is
 * uploaded; data of another account is removed from this device first. That needs the `answer` for exactly
 * this data and address (see `OtherData`): without it nothing changes, and it throws an `UnansweredError`.
 * `isFirstStart`: the setup is not finished, so the settings chosen in it give way to an account that is in use.
 */
export function claimDevice(db: Database, userId: string, email = '', isFirstStart = false, answer?: string) {
  return db.transaction('rw', db.records, db.meta, async () => {
    const owner = await db.getMeta<string>('owner')
    if (owner !== undefined && owner !== userId) {
      const other = await readOtherData(db, email)
      if (other && other.answer !== answer) throw new UnansweredError(email)
      await db.records.clear()
      await db.meta.clear()
    }
    // Finished since an earlier login: the settings are the user's now.
    if (!isFirstStart) await db.meta.delete('firstStart')
    // `own` stays: what this device sent then is not a sign that the account is in use.
    else if ((await db.getMeta('lastSync')) === undefined && !(await db.getMeta('firstStart'))) await db.setMeta('firstStart', 'undecided')
    await db.setMeta('owner', userId)
    await db.setMeta('email', email)
    await db.meta.delete('loggedOut')
  })
}

/**
 * For going on without the account before the first sync is complete. If nothing has arrived from the account,
 * the device forgets it, and its data belongs to no account again. Otherwise it stays tied to the account,
 * so that the data of two accounts never mixes.
 */
export function releaseDevice(db: Database) {
  return db.transaction('rw', db.records, db.meta, async () => {
    if ((await db.getMeta('lastSync')) !== undefined || (await db.getMeta('cursor')) !== undefined) {
      await db.setMeta('loggedOut', true)
      return
    }
    await db.meta.clear()
    // Some may have been sent already, but the next account does not have them.
    await db.records.where('dirty').equals(0).modify({ dirty: 1 })
  })
}

const toChange = ({ kind, id, data, deleted, updatedAt }: Change): Change => ({ kind, id, data, deleted, updatedAt })

/** Runs one complete exchange. Safe to repeat after stopping anywhere. */
export async function sync(db: Database, remote: Remote, userId: string): Promise<void> {
  const asOwner = <T>(work: () => Promise<T>) =>
    db.transaction('rw', db.records, db.meta, async () => {
      if ((await db.getMeta('owner')) !== userId || (await db.getMeta('loggedOut'))) throw new OwnerChangedError()
      return work()
    })

  const startedAt = Date.now()
  const { cursor, lastSync } = await asOwner(async () => ({
    cursor: (await db.getMeta<number>('cursor')) ?? 0,
    lastSync: await db.getMeta<number>('lastSync'),
  }))

  if (lastSync === undefined) await decideFirstStart(db, remote, asOwner)
  await yieldToAccount(db, remote, { asOwner, cursor, isFirst: lastSync === undefined })

  for (;;) {
    const batch = await asOwner(() => db.records.where('dirty').equals(1).limit(PUSH_SIZE).toArray())
    if (!batch.length) break
    await remote.push(batch.map(toChange))
    await asOwner(async () => {
      const current = await db.records.bulkGet(batch.map(({ kind, id }) => [kind, id]))
      // Records that were edited again during the upload stay dirty.
      const sent = current.filter((record, i) => record && record.updatedAt === batch[i].updatedAt)
      await db.records.bulkPut(sent.map((record) => ({ ...record!, dirty: 0 as const })))
    })
  }

  // After a long absence this device may have missed deletions, so it compares everything.
  const seen = lastSync !== undefined && startedAt - lastSync > FULL_SYNC_AFTER_MS ? new Set<string>() : null
  // So does the first sync: what arrived before an interruption may have been changed or removed here since.
  let position = seen || lastSync === undefined ? 0 : cursor
  for (;;) {
    const page = await remote.pull(position, PULL_SIZE)
    if (!page.length) break
    position = page.at(-1)!.rev
    await asOwner(async () => {
      const local = await db.records.bulkGet(page.map(({ kind, id }) => [kind, id]))
      const accepted = page.filter((record, i) => {
        const mine = local[i]
        // A change that is not uploaded yet wins if it is newer. Everything else follows the account.
        return !mine?.dirty || record.updatedAt > mine.updatedAt
      })
      await db.records.bulkPut(accepted.map((record) => ({ ...toChange(record), dirty: 0 as const })))
      await db.setMeta('cursor', Math.max(position, cursor))
    })
    for (const { kind, id } of page) seen?.add(`${kind}/${id}`)
  }

  await asOwner(async () => {
    const isOutdated = (record: StoredRecord) =>
      !record.dirty &&
      (seen ? !seen.has(`${record.kind}/${record.id}`) : record.deleted && startedAt - record.updatedAt > FULL_SYNC_AFTER_MS)
    await db.records.filter(isOutdated).delete()
    await db.setMeta('lastSync', startedAt)
  })
}
