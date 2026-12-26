import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icon } from '../components/Icon.tsx'
import { db } from '../data/db.ts'
import { getLesson } from './lesson.ts'
import { useFinishedChapters } from './progress.ts'
import { closeCard, countStages, STAGES, STAGES_CHAPTER, START, startCard } from './start.ts'

/** The way into the guide "Start here", on Home. */
export function StartCard() {
  const { t, i18n } = useTranslation()
  const finished = useFinishedChapters()
  const { chapters } = getLesson(START, i18n.language)!
  const card = finished && startCard(finished, chapters.map(({ id }) => id))
  if (!card) return null

  const content = () => {
    if (card.kind === 'new') return { to: '', above: null, title: t('start.new'), below: t('start.meta') }
    if (card.kind === 'chapter') {
      const index = chapters.findIndex(({ id }) => id === card.chapter)
      return {
        to: `?chapter=${card.chapter}`,
        above: t('start.title'),
        title: t('start.continue', { chapter: chapters[index].title }),
        below: t('learn.chapter', { number: index + 1, count: chapters.length }),
      }
    }
    const { title, blocks } = chapters.find(({ id }) => id === STAGES_CHAPTER)!
    const stages = blocks.flatMap((block) => (block.kind === 'stages' ? block.items : []))
    return {
      to: `?chapter=${STAGES_CHAPTER}`,
      above: title,
      title: t('start.stage', { number: STAGES.indexOf(card.stage) + 1, stage: stages.find(({ id }) => id === card.stage)!.title }),
      below: t('start.stagesDone', { done: countStages(finished), total: STAGES.length }),
    }
  }
  const { to, above, title, below } = content()
  return (
    <div className="relative lg:col-span-2">
      <Link to={`/learn/start${to}`} className="flex flex-col gap-0.5 rounded-[20px] bg-accent py-4 pr-14 pl-4.5 text-on-accent">
        {above && <span className="text-sm">{above}</span>}
        <span className="text-lg leading-6 font-bold">{title}</span>
        <span className="text-sm">{below}</span>
      </Link>
      <button
        type="button"
        aria-label={t('start.close')}
        title={t('start.close')}
        onClick={() => {
          void closeCard(db)
          // The card goes away, and the focus with it.
          document.querySelector<HTMLElement>('[data-page-title]')?.focus()
        }}
        className="absolute top-1.5 right-1.5 flex size-11 items-center justify-center rounded-chip text-on-accent outline-offset-[-4px] focus-visible:outline-on-accent"
      >
        <Icon name="close" size={20} />
      </button>
    </div>
  )
}
