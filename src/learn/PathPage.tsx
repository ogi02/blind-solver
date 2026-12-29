// The addresses of the learning path, and the old ones that lead to it.
import { useTranslation } from 'react-i18next'
import { Navigate, useParams, useSearchParams } from 'react-router'
import { useStorageFailed } from '../data/live.ts'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { Page } from '../shell/Page.tsx'
import { SolvesPage } from '../solves/SolvesPage.tsx'
import { CasePage } from './CasePage.tsx'
import { ChapterView } from './ChapterView.tsx'
import { getLesson } from './lesson.ts'
import { LessonPage } from './LessonPage.tsx'
import { LettersPage } from './LettersPage.tsx'
import { NotationPage } from './LearnPage.tsx'
import { FAILS, oldGuideAddress, pathOf, TEXTS, type TextStep } from './path.ts'
import { StepBar } from './PathParts.tsx'
import { NOTHING, useFinishedChapters } from './progress.ts'
import { useChapterIndex } from './useChapterIndex.ts'

/** One step. The keys start each with its own state and focus. */
export function PathPage() {
  const { step } = useParams()
  const [params] = useSearchParams()
  // A chapter of step 7 before #124.
  if (step === 'first' && params.get('chapter') === 'fails') return <Navigate to={FAILS} replace />
  switch (step) {
    case 'letters':
      return <LettersPage isStep />
    case 'notation':
      return <NotationPage isStep />
    case 'corners':
    case 'edges':
      return <LessonPage key={step} step={step} />
    case 'solves':
      return <SolvesPage />
    case 'start':
    case 'first':
    case 'next':
      return <TextStepPage key={step} step={step} />
    default:
      return <NotFoundPage />
  }
}

function TextStepPage({ step }: { step: Exclude<TextStep, 'corners' | 'edges'> }) {
  const { t, i18n } = useTranslation()
  const { content, name } = TEXTS[step]
  const chapters = getLesson(content, i18n.language)!.all
  return (
    <Page title={t(`path.steps.${step}`)} back="/learn">
      <StepBar step={step} />
      <ChapterView name={name} chapters={chapters} index={useChapterIndex(name, chapters, step)} type="edge" step={step} />
    </Page>
  )
}

/** One alg, opened from a lesson of the path, which it leads back to. */
export function PathCasePage() {
  const { step } = useParams()
  return step === 'corners' || step === 'edges' ? <CasePage step={step} /> : <NotFoundPage />
}

/** The addresses of the guide "Start here" before #100. */
export function OldGuide() {
  const [params] = useSearchParams()
  const finished = useFinishedChapters()
  const hasFailed = useStorageFailed()
  if (!finished && !hasFailed) return null
  return <Navigate to={oldGuideAddress(params.get('chapter'), params.get('stage'), finished ?? NOTHING)} replace />
}

/** The addresses of the example solves before #100. */
export function OldSolves() {
  const { number } = useParams()
  return <Navigate to={pathOf('solves') + (number ? `/${number}` : '')} replace />
}
