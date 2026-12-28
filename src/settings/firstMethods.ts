// The first setup stores "none" for big cubes (#96). People who used the app before may have nothing
// stored, which means r2 and U2, so what the setup stored gives way when their data arrives later:
// by logging in to their account, or from a backup.
import type { PieceType } from '../cube'
import type { Database, StoredRecord } from '../data/db.ts'
import type { Change, Remote } from '../sync/engine.ts'
import { ALL_PIECE_TYPES, DEFAULT_USER_SETTINGS, NONE } from './schema.ts'

const METHOD_SETTINGS = ['active', 'learning']
const isMethods = ({ kind, id }: Pick<StoredRecord, 'kind' | 'id'>) => kind === 'setting' && METHOD_SETTINGS.includes(id)

type Version = Pick<StoredRecord, 'data' | 'updatedAt'>

/**
 * Methods that are not dated: 1, 2, ... for the first setup (`Database.saveFirst`) and for settings from
 * before the database (`Database.fill`), and this for the defaults of someone who used the app before.
 */
const DEFAULTS_AT = 1_000_000
const isUndated = ({ updatedAt }: Pick<StoredRecord, 'updatedAt'>) => updatedAt < 2 * DEFAULTS_AT
const isDefaults = ({ updatedAt }: Pick<StoredRecord, 'updatedAt'>) => updatedAt === DEFAULTS_AT
/** Chosen in the first setup and not changed since. */
export const isFirstChoice = (record: StoredRecord) => isMethods(record) && record.updatedAt < DEFAULTS_AT

/**
 * Stores what a missing value means for someone who finished the setup before, so that "none" from the
 * first setup of another device cannot replace it. In one transaction, because two tabs may do this at once.
 */
export function keepDefaultMethods(db: Database) {
  return db.transaction('rw', db.records, async () => {
    // Also if it is marked as deleted.
    if (await db.records.get(['setting', 'active'])) return
    const data = DEFAULT_USER_SETTINGS.active
    await db.records.put({ kind: 'setting', id: 'active', data, deleted: false, updatedAt: DEFAULTS_AT, dirty: 1 })
  })
}

/** How much a method says about its user: "none" and then the default are what people get without choosing. */
const weight = (type: PieceType, method: unknown) => (method === NONE ? 0 : method === DEFAULT_USER_SETTINGS.active[type] ? 1 : 2)

/**
 * Two versions of the active methods without a date say nothing about which is newer, so each piece type
 * is decided by itself, the same in every order of logins: "none", then the default method, then any
 * other method. Between two other methods `theirs` wins, the one of the account or the backup.
 * `null` if one of them has a date: then the usual rules apply.
 */
export function mergeActive(mine: StoredRecord, theirs: Version): StoredRecord | null {
  if (mine.deleted || !isUndated(mine) || !isUndated(theirs) || !theirs.data) return null
  const methodsOf = ({ data }: Version) => ({ ...DEFAULT_USER_SETTINGS.active, ...(data as object) }) as Record<PieceType, unknown>
  const [here, there] = [methodsOf(mine), methodsOf(theirs)]
  const data = Object.fromEntries(
    ALL_PIECE_TYPES.map((type) => [type, weight(type, here[type]) > weight(type, there[type]) ? here[type] : there[type]]),
  )
  return { ...mine, data, updatedAt: Math.max(mine.updatedAt, theirs.updatedAt) + 1, dirty: 1 }
}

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

type Exchange = {
  asOwner: <T>(work: () => Promise<T>) => Promise<T>
  /** What the device has already seen of the account. */
  cursor: number
  isFirst: boolean
}

/** Everything in the account after this position. */
async function pullAll(remote: Remote, after: number) {
  const all: Change[] = []
  for (;;) {
    const page = await remote.pull(after, 500)
    if (!page.length) return all
    after = page.at(-1)!.rev
    all.push(...page)
  }
}

/** Without what this device sent itself, before the connection was lost. */
async function fromOthers(db: Database, inAccount: Change[]) {
  const local = await db.records.bulkGet(inAccount.map(({ kind, id }) => [kind, id]))
  return inAccount.flatMap((theirs, i) => {
    const mine = local[i]
    return mine && !mine.dirty && mine.updatedAt === theirs.updatedAt ? [] : [{ mine, theirs }]
  })
}

/**
 * Before the first exchange, if the setup is not finished here: an account that is in use has its own
 * settings, also where nothing is stored, so those of the setup go. An empty account gets them.
 */
export async function decideFirstStart(db: Database, remote: Remote, asOwner: Exchange['asOwner']) {
  if ((await asOwner(() => db.getMeta('firstStart'))) !== 'undecided') return
  const inAccount = await pullAll(remote, 0)
  await asOwner(async () => {
    // A backup was restored meanwhile.
    if ((await db.getMeta('firstStart')) !== 'undecided') return
    const isInUse = (await fromOthers(db, inAccount)).some(({ theirs }) => !theirs.deleted)
    if (isInUse) await db.records.where('kind').equals('setting').and(({ dirty }) => dirty === 1).delete()
    await (isInUse ? db.meta.delete('firstStart') : db.setMeta('firstStart', 'own'))
  })
}

/**
 * Before an exchange with an account: decides between methods without a date here and there. Needed for
 * the first exchange, and when a device that has an account stored the defaults just now.
 */
export async function yieldToAccount(db: Database, remote: Remote, { asOwner, cursor, isFirst }: Exchange) {
  const isUndecided = (record: StoredRecord) =>
    isMethods(record) && isUndated(record) && (isFirst || (isDefaults(record) && record.dirty === 1))
  if (!(await asOwner(() => db.records.where('kind').equals('setting').filter(isUndecided).first()))) return
  // The first time from the start: an exchange that was interrupted may have moved the cursor.
  const inAccount = await pullAll(remote, isFirst ? 0 : cursor)
  await asOwner(async () => {
    const others = await fromOthers(db, inAccount)
    // From here on the device may have data of the account: see `releaseDevice`.
    if (others.length) await db.setMeta('cursor', cursor)
    for (const { mine, theirs } of others) {
      if (!mine || !isUndecided(mine)) continue
      const merged = mine.id === 'active' ? mergeActive(mine, theirs) : null
      // Without `dirty` it is not sent, and the exchange replaces it.
      await db.records.put(merged ?? { ...mine, dirty: 0 })
    }
    // Asks for all of `inAccount`: these methods may be what this device sent.
    const hasActive = inAccount.some(({ kind, id }) => kind === 'setting' && id === 'active')
    if (others.length && !hasActive) await restoreDefaultMethods(db)
  })
}
