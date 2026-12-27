import { useSearchParams } from 'react-router'
import type { Chapter } from './lesson.ts'
import { resumeChapter, type Step } from './path.ts'
import { chapterId, useFinishedChapters } from './progress.ts'

/** The chapter in the address, or where the user stopped reading. `step` is for the chapters of the learning path. */
export function useChapterIndex(name: string, chapters: readonly Chapter[], step?: Step) {
  const [params] = useSearchParams()
  const finished = useFinishedChapters()
  const asked = chapters.findIndex(({ id }) => id === params.get('chapter'))
  if (asked >= 0) return asked
  if (!finished) return 0
  const stopped = step && resumeChapter(finished, step)
  return Math.max(0, chapters.findIndex(({ id }) => (step ? id === stopped : !finished.has(chapterId(name, id)))))
}
