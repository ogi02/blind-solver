// The first setup stores "none" for big cubes (#96). People who used the app before may have nothing
// stored, which means r2 and U2, so what the setup stored gives way when their data arrives later:
// by logging in to their account, or from a backup.
import type { Database, StoredRecord } from '../data/db.ts'
import type { Change, Remote } from '../sync/engine.ts'
import { NONE } from './schema.ts'

const METHOD_SETTINGS = ['active', 'learning']
const isMethods = ({ kind, id }: Pick<StoredRecord, 'kind' | 'id'>) => kind === 'setting' && METHOD_SETTINGS.includes(id)

/** Not a date, but a count from 1: see `Database.saveFirst` and `Database.fill`. */
const isUndated = ({ updatedAt }: Pick<StoredRecord, 'updatedAt'>) => updatedAt < 1_000_000
/** Chosen in the first setup and not changed since. */
export const isFirstChoice = (record: StoredRecord) => isMethods(record) && isUndated(record)

/** The stored active methods without "none", so that those types have their default method again. */
function withDefaultMethods(record: StoredRecord): StoredRecord {
  const data = Object.fromEntries(Object.entries(record.data as object).filter(([, method]) => method !== NONE))
  return { ...record, data, updatedAt: record.updatedAt + 1, dirty: 1 }
}

/** For data of someone who used the app before and has no active methods stored. Call it in a transaction. */
export async function restoreDefaultMethods(db: Database) {
  const active = await db.records.get(['setting', 'active'])
  if (active && !active.deleted && isFirstChoice(active)) await db.records.put(withDefaultMethods(active))
}

/** Whether the first setup is for someone new, so that it starts without methods for big cubes. */
export async function isNewUser(db: Database) {
  const known = await db.records.filter((record) => record.kind !== 'setting' || isMethods(record)).first()
  return known === undefined
}

/** Before the first exchange with an account: its methods win over those of the first setup on this device. */
export async function yieldToAccount(db: Database, remote: Remote, asOwner: <T>(work: () => Promise<T>) => Promise<T>) {
  const hasFirstChoice = () => db.records.where('kind').equals('setting').filter(isFirstChoice).first()
  if (!(await asOwner(hasFirstChoice))) return
  const inAccount: Change[] = []
  for (let after = 0; ; ) {
    const page = await remote.pull(after, 500)
    if (!page.length) break
    after = page.at(-1)!.rev
    inAccount.push(...page)
  }
  await asOwner(async () => {
    const local = await db.records.bulkGet(inAccount.map(({ kind, id }) => [kind, id]))
    // What this device sent itself, before the connection was lost, says nothing about an earlier use.
    const earlier = inAccount.filter((record, i) => local[i]?.updatedAt !== record.updatedAt || (isUndated(record) && local[i]?.dirty))
    if (!earlier.length) return
    const stored = earlier.filter(isMethods)
    const mine = await db.records.bulkGet(stored.map(({ kind, id }) => [kind, id]))
    // Not sent, so the exchange replaces them.
    await db.records.bulkPut(mine.filter((record) => record !== undefined).filter(isFirstChoice).map((record) => ({ ...record, dirty: 0 as const })))
    if (!stored.some(({ id }) => id === 'active')) await restoreDefaultMethods(db)
  })
}
