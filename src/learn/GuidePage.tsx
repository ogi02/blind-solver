import { useTranslation } from 'react-i18next'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { ChapterView } from './ChapterView.tsx'
import { getLesson } from './lesson.ts'
import { useChapterIndex } from './useChapterIndex.ts'

/** Chapters like those of a lesson, but not about one method. */
export function GuidePage({ name }: { name: 'multiblind' | 'bigblind' }) {
  const { t, i18n } = useTranslation()
  const { from, backState } = useOrigin()
  const { chapters } = getLesson(name, i18n.language)!
  return (
    <Page title={t(`${name}.title`)} back={from ?? '/learn'} backState={backState}>
      {/* Only big cubes have the inner slices that are shown in the user's style. */}
      <ChapterView name={name} chapters={chapters} index={useChapterIndex(name, chapters)} type="edge" size={name === 'bigblind' ? 5 : undefined} />
    </Page>
  )
}
