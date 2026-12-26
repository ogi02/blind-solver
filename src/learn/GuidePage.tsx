import { useTranslation } from 'react-i18next'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { ChapterView } from './ChapterView.tsx'
import { getLesson } from './lesson.ts'
import { useFinishedChapters } from './progress.ts'
import { currentStage, STAGES_CHAPTER, START } from './start.ts'
import { useChapterIndex } from './useChapterIndex.ts'

/** Chapters like those of a lesson, but not about one method. `name` is that of the file in `content`. */
export function GuidePage({ name, title, whenRead }: { name: string; title: string; whenRead?: string }) {
  const { i18n } = useTranslation()
  const { from, backState } = useOrigin()
  const { chapters } = getLesson(name, i18n.language)!
  return (
    <Page title={title} back={from ?? '/learn'} backState={backState}>
      <ChapterView name={name} chapters={chapters} index={useChapterIndex(name, chapters, whenRead)} type="edge" />
    </Page>
  )
}

export function MultiblindPage() {
  const { t } = useTranslation()
  return <GuidePage name="multiblind" title={t('multiblind.title')} />
}

/** Once everything is read, it opens at the stages that are left. */
export function StartPage() {
  const { t } = useTranslation()
  const finished = useFinishedChapters()
  return <GuidePage name={START} title={t('start.title')} whenRead={finished && currentStage(finished) ? STAGES_CHAPTER : undefined} />
}
