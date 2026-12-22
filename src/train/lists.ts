// The user's own lists of cases in a deck, such as "Mix-ups", for the trainer's filter. Synced like everything else.
import { db, type Database } from '../data/db.ts'
import { createLive } from '../data/live.ts'

export type CaseList = { id: string; deck: string; name: string; cases: string[] }

export const MAX_LIST_NAME = 40

function parseList(id: string, data: unknown): CaseList | null {
  if (typeof data !== 'object' || data === null) return null
  const { deck, name, cases } = data as Record<string, unknown>
  const isValid =
    typeof deck === 'string' &&
    typeof name === 'string' &&
    Array.isArray(cases) &&
    cases.every((item) => typeof item === 'string')
  return isValid ? { id, deck, name, cases: cases as string[] } : null
}

async function readLists(database: Database): Promise<CaseList[]> {
  const records = await database.list('algList')
  return records
    .map(({ id, data }) => parseList(id, data))
    .filter((list) => list !== null)
    .sort((a, b) => a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1))
}

/** `null` until they are loaded. */
export const useLists = createLive(() => readLists(db))

export const newListId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

export const saveList = (database: Database, { id, ...data }: CaseList) => database.save('algList', [{ id, data }])
export const removeList = (database: Database, id: string) => database.remove('algList', [id])
