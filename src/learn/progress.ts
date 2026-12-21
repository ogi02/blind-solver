// Which chapters are finished.
import { db, type Database } from '../data/db.ts'
import { createLive } from '../data/live.ts'

export const useFinishedChapters = createLive(
  async (): Promise<ReadonlySet<string>> => new Set((await db.list('lesson')).map(({ id }) => id)),
)

export const chapterId = (caseSet: string, chapter: string) => `${caseSet}/${chapter}`
export const finishChapter = (database: Database, caseSet: string, chapter: string) =>
  database.save('lesson', [{ id: chapterId(caseSet, chapter), data: true }])
