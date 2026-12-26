import { useSearchParams } from 'react-router'
import type { Chapter } from './lesson.ts'
import { chapterId, useFinishedChapters } from './progress.ts'

/** The chapter in the address, or where the user stopped reading. `whenRead` is for when all are finished. */
export function useChapterIndex(name: string, chapters: readonly Chapter[], whenRead?: string) {
  const [params] = useSearchParams()
  const finished = useFinishedChapters()
  const indexOf = (id: string | null | undefined) => chapters.findIndex((chapter) => chapter.id === id)
  const asked = indexOf(params.get('chapter'))
  if (asked >= 0) return asked
  const unread = chapters.findIndex(({ id }) => finished && !finished.has(chapterId(name, id)))
  return Math.max(0, unread >= 0 || !finished ? unread : indexOf(whenRead))
}
