import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Icon } from '../components/Icon.tsx'
import { getLesson } from './lesson.ts'
import { resumeAddress, resumeChapter, STEPS, TEXTS, type Card } from './path.ts'
import { useFinishedChapters } from './progress.ts'

type ContinueCardProps = {
  card: Card
  onClose: () => void
  /** For a card that was brought back. */
  focusOnMount: boolean
}

/** The way back to the learning path, on Home. */
export function ContinueCard({ card, onClose, focusOnMount }: ContinueCardProps) {
  const { t, i18n } = useTranslation()
  const finished = useFinishedChapters()
  const link = useRef<HTMLAnchorElement>(null)
  const shouldFocus = useRef(focusOnMount)
  useEffect(() => {
    if (shouldFocus.current) link.current?.focus()
  }, [])
  if (!finished) return null
  const { step, isNew } = card
  const chapter = step in TEXTS && getLesson(TEXTS[step as keyof typeof TEXTS].content, i18n.language)!.all.find(({ id }) => id === resumeChapter(finished, step))
  return (
    <div className="relative lg:col-span-2">
      <Link ref={link} to={resumeAddress(finished, step)} className="flex flex-col gap-0.5 rounded-[20px] bg-accent py-4 pr-14 pl-4.5 text-on-accent">
        <span className="text-sm">{t(isNew ? 'path.new' : 'path.continue')}</span>
        <span className="text-lg leading-6 font-bold">
          {t('path.card', { number: STEPS.indexOf(step) + 1, count: STEPS.length, step: t(`path.steps.${step}`) })}
        </span>
        <span className="text-sm">{isNew ? t('path.title') : chapter ? chapter.title : t(step === 'letters' ? 'learn.lettersMeta' : step === 'notation' ? 'learn.notationMeta' : 'solves.meta')}</span>
      </Link>
      <button
        type="button"
        aria-label={t('path.close')}
        title={t('path.close')}
        onClick={onClose}
        className="absolute top-1.5 right-1.5 flex size-11 items-center justify-center rounded-chip text-on-accent outline-offset-[-4px] focus-visible:outline-on-accent"
      >
        <Icon name="close" size={20} />
      </button>
    </div>
  )
}
