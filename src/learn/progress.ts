// Which chapters are finished.
import { db, type Database } from '../data/db.ts'
import { createLive } from '../data/live.ts'

export const useFinishedChapters = createLive(
  async (): Promise<ReadonlySet<string>> => new Set((await db.list('lesson')).map(({ id }) => id)),
)

/** For what is shown before the finished chapters are known. */
export const NOTHING: ReadonlySet<string> = new Set()

/**
 * What is stored for something that is done. An app from before the learning path (#100) stored `true`. Then the lessons
 * were how people learned; now a chapter can also be read to look something up, which says nothing about where they are.
 */
const DONE = 'path'
/** Only what was done before there was a path. */
export const useOldChapters = createLive(
  async (): Promise<ReadonlySet<string>> => new Set((await db.list('lesson')).flatMap(({ id, data }) => (data === true ? [id] : []))),
)

/** What is done already stays as it is stored, so that old progress is not taken for new. */
export async function saveDone(database: Database, ids: readonly string[]) {
  const known = new Set((await database.list('lesson')).map(({ id }) => id))
  await database.save('lesson', ids.filter((id) => !known.has(id)).map((id) => ({ id, data: DONE })))
}

export const chapterId = (caseSet: string, chapter: string) => `${caseSet}/${chapter}`
export const finishChapter = (database: Database, caseSet: string, chapter: string) =>
  saveDone(database, [chapterId(caseSet, chapter)])
