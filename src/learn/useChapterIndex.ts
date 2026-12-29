import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { usePlaceState } from '../shell/usePlace.ts'
import type { Chapter } from './lesson.ts'
import { resumeChapter, type Step } from './path.ts'
import { chapterId, useFinishedChapters } from './progress.ts'

/**
 * The chapter in the address, or where the user stopped reading. That one stays when the user reads on and comes back.
 * `step` is for the chapters of the learning path.
 */
export function useChapterIndex(name: string, chapters: readonly Chapter[], step?: Step) {
  const [params] = useSearchParams()
  const finished = useFinishedChapters()
  const asked = chapters.findIndex(({ id }) => id === params.get('chapter'))
  const [opened, setOpened] = usePlaceState<string | null>(`chapter ${name}`, null)
  const stopped = step && finished && resumeChapter(finished, step)
  const before = chapters.findIndex(({ id }) => id === opened)
  const index =
    asked >= 0 ? asked : before >= 0 ? before : !finished ? 0 : Math.max(0, chapters.findIndex(({ id }) => (step ? id === stopped : !finished.has(chapterId(name, id)))))
  const shown = asked < 0 && finished ? chapters.at(index)?.id : undefined
  useEffect(() => {
    if (shown !== undefined && shown !== opened) setOpened(shown)
  })
  return index
}
