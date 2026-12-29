// Changing many records at once, with a way back.
import type { Database, RecordKind, StoredRecord } from './db.ts'

/** What a change replaced (`undefined`: nothing) and what it left. */
export type Undo = { before: StoredRecord | undefined; after: StoredRecord }[]

const keyOf = ({ kind, id }: StoredRecord): [string, string] => [kind, id]

/** Saves and removes records in one step, and returns what `undoChange` needs. */
export function changeWithUndo(
  db: Database,
  kind: RecordKind,
  saved: readonly { id: string; data: unknown }[],
  removed: readonly string[] = [],
): Promise<Undo> {
  const keys = [...saved.map(({ id }) => id), ...removed].map((id): [string, string] => [kind, id])
  return db.transaction('rw', db.records, async () => {
    const before = await db.records.bulkGet(keys)
    if (saved.length) await db.save(kind, saved)
    if (removed.length) await db.remove(kind, removed)
    const after = await db.records.bulkGet(keys)
    return after.map((record, i) => ({ before: before[i], after: record! }))
  })
}

/** The account's database gives the keys of an object back in another order. */
function isSame(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  const [mine, other] = [Object.entries(a), new Map(Object.entries(b))]
  return mine.length === other.size && mine.every(([key, value]) => other.has(key) && isSame(value, other.get(key)))
}

/**
 * Whether nobody changed the record since. A later save counts as a change, even with the same content. An
 * earlier time does not: the account moves times back that a clock running ahead has set.
 */
const isUntouched = (now: StoredRecord | undefined, after: StoredRecord) =>
  now !== undefined && now.updatedAt <= after.updatedAt && now.deleted === after.deleted && isSame(now.data, after.data)

/** A restored pair keeps the time it was saved, which is its place among the new flashcards. */
function restoredData({ kind, data, updatedAt }: StoredRecord): unknown {
  return kind === 'pair' && typeof data === 'object' && data !== null ? { savedAt: updatedAt, ...data } : data
}

/**
 * Brings back what was there before. Records changed since then stay as they are. A new change like any other,
 * so that the account and other devices get it even if they have the first one already.
 */
export function undoChange(db: Database, undo: Undo) {
  return db.transaction('rw', db.records, async () => {
    const current = await db.records.bulkGet(undo.map(({ after }) => keyOf(after)))
    const now = Date.now()
    const restored = undo.flatMap(({ before, after }, i): StoredRecord[] => {
      const record = current[i]
      if (!record || !isUntouched(record, after)) return []
      const isGone = !before || before.deleted
      return [
        {
          kind: after.kind,
          id: after.id,
          data: isGone ? null : restoredData(before),
          deleted: isGone,
          updatedAt: Math.max(now, record.updatedAt + 1),
          dirty: 1,
        },
      ]
    })
    await db.records.bulkPut(restored)
  })
}
