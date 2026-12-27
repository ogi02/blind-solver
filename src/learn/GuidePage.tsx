import { useTranslation } from 'react-i18next'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { ChapterView } from './ChapterView.tsx'
import { getLesson } from './lesson.ts'
import { useChapterIndex } from './useChapterIndex.ts'

const NAME = 'multiblind'

/** Chapters like those of a lesson, but not about one method. */
export function MultiblindPage() {
  const { t, i18n } = useTranslation()
  const { from, backState } = useOrigin()
  const { chapters } = getLesson(NAME, i18n.language)!
  return (
    <Page title={t('multiblind.title')} back={from ?? '/learn'} backState={backState}>
      <ChapterView name={NAME} chapters={chapters} index={useChapterIndex(NAME, chapters)} type="edge" />
    </Page>
  )
}
