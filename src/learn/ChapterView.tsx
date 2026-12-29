import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useNavigationType } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import type { CubeSize, PieceType } from '../cube'
import { db } from '../data/db.ts'
import type { CaseSet } from '../methods/cases.ts'
import { useOrigin } from '../shell/origin.ts'
import { PlaceScope } from '../shell/PlaceScope.tsx'
import { watchSaving } from '../shell/unsaved.ts'
import { Blocks } from './Blocks.tsx'
import type { Chapter } from './lesson.ts'
import type { Step } from './path.ts'
import { NextStep } from './PathParts.tsx'
import { finishChapter } from './progress.ts'

type ChapterViewProps = {
  /** Of the lesson or guide, for the progress. */
  name: string
  chapters: Chapter[]
  index: number
  /** What letters without a piece type stand for. */
  type: PieceType
  set?: CaseSet
  /** Of the cube that the algs are for, without a `set`. */
  size?: CubeSize
  /** Of the learning path: the last chapter leads on to the next step. */
  step?: Step
  /** Below the text. */
  children?: ReactNode
}

/** One chapter of a lesson or guide, with the way to the others. */
export function ChapterView({ name, chapters, index, type, set, size, step, children }: ChapterViewProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  // Where the lesson was opened from stays known in its other chapters.
  const { from, backState } = useOrigin()
  const state = { keepFocus: true, from, backState }
  const { id, title, blocks } = chapters[index]
  const next = chapters.at(index + 1)
  const address = (chapter: Chapter) => `?chapter=${chapter.id}`

  // A new chapter starts at its heading, also for screen readers.
  const heading = useRef<HTMLHeadingElement>(null)
  const shown = useRef(id)
  const isBack = useNavigationType() === 'POP'
  useEffect(() => {
    if (shown.current === id) return
    shown.current = id
    // Back in the history, the page is where it was.
    heading.current?.focus({ preventScroll: isBack })
  }, [id, isBack])

  return (
    <article className="flex max-w-prose flex-col gap-4 leading-6">
      {chapters.length > 1 && <div className="flex flex-col gap-1.5">
        <p className="text-[13px] text-muted">{t('learn.chapter', { number: index + 1, count: chapters.length })}</p>
        <select
          aria-label={t('learn.chapters')}
          value={id}
          onChange={(event) => void navigate(`?chapter=${event.target.value}`, { state })}
          className="h-11 w-full rounded-chip border border-border bg-surface px-2.5 text-sm"
        >
          {chapters.map((chapter, number) => (
            <option key={chapter.id} value={chapter.id}>
              {number + 1}. {chapter.title}
            </option>
          ))}
        </select>
      </div>}
      <h2 ref={heading} tabIndex={-1} className="text-[22px] leading-7 font-bold outline-none">
        {title}
      </h2>
      {/* The key starts every chapter with the basic way. */}
      <PlaceScope key={id} name={id}>
        <Blocks blocks={blocks} type={type} set={set} size={size} />
      </PlaceScope>
      {children}
      <div className="mt-2 flex gap-2.5 *:flex-1">
        {index > 0 && (
          <Link to={address(chapters[index - 1])} state={state} className={secondaryButton}>
            {t('learn.previous')}
          </Link>
        )}
        {step && !next ? (
          <NextStep step={step} chapter={id} className={`${primaryButton} flex-2!`} />
        ) : (
          <Link
            to={next ? address(next) : '/learn'}
            state={next && state}
            onClick={() => watchSaving(finishChapter(db, name, id), { opensPage: true })}
            className={primaryButton}
          >
            {t(next ? 'learn.next' : 'learn.finish')}
          </Link>
        )}
      </div>
    </article>
  )
}
