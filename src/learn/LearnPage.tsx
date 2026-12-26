import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { SegmentedControl } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { METHODS, type MethodId, type PieceType } from '../cube'
import { longMethodName } from '../settings/labels.ts'
import { PieceGroups } from '../settings/PieceGroups.tsx'
import { ALL_PIECE_TYPES } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { Blocks } from './Blocks.tsx'
import { getLesson } from './lesson.ts'
import { chapterId, useFinishedChapters } from './progress.ts'
import { START } from './start.ts'
import { progressOf, useSolveRecords } from '../solves/progress.ts'
import { SOLVES } from '../solves/solves.ts'

export function LearnPage() {
  const { t } = useTranslation()
  const [{ learning }] = useUserSettings()
  const startStatus = useChapterStatus(START)
  const multiblindStatus = useChapterStatus('multiblind')
  const records = useSolveRecords() ?? []
  const solved = SOLVES.filter((_, index) => progressOf(records, index + 1).isFinished).length
  const [show, setShow] = useState<'learning' | 'all'>('learning')
  const methodsOf = (type: PieceType) => METHODS[type].filter(({ id }) => show === 'all' || learning[type].includes(id))
  return (
    <Page
      title={t('pages.learn.title')}
      actions={
        <SegmentedControl
          label={t('learn.show')}
          options={[
            { value: 'learning', label: t('learn.learning') },
            { value: 'all', label: t('learn.all') },
          ]}
          value={show}
          onChange={setShow}
        />
      }
    >
      <div className="flex flex-col gap-2.5">
        <PageCard to="/learn/start" sign="1" title={t('start.title')} meta={startStatus ?? t('start.meta')} />
        <PageCard to="/learn/solves" sign="10" title={t('solves.title')} meta={solved ? t('solves.count', { done: solved, total: SOLVES.length }) : t('solves.meta')} />
        <PageCard to="/learn/letters" sign="A" title={t('learn.letters')} meta={t('learn.lettersMeta')} />
        <PageCard to="/learn/notation" sign="R'" title={t('learn.notation')} meta={t('learn.notationMeta')} />
      </div>
      <PieceGroups types={ALL_PIECE_TYPES.filter((type) => methodsOf(type).length > 0)}>
        {(type) => (
          <ul className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
            {methodsOf(type).map(({ id }) => (
              <li key={id}>
                <MethodRow type={type} method={id} />
              </li>
            ))}
          </ul>
        )}
      </PieceGroups>
      <PageCard to="/learn/multiblind" sign="×3" title={t('multiblind.title')} meta={multiblindStatus ?? t('multiblind.meta')} />
    </Page>
  )
}

function PageCard({ to, sign, title, meta }: { to: string; sign: string; title: string; meta: string }) {
  return (
    <Link to={to} className="flex items-center gap-3.5 rounded-card border border-border bg-surface px-4 py-3">
      <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-surface-2 font-mono font-bold text-accent-text">
        {sign}
      </span>
      <span className="flex flex-1 flex-col">
        <span className="font-semibold">{title}</span>
        <span className="text-[13px] text-muted">{meta}</span>
      </span>
      <Icon name="forward" size={16} />
    </Link>
  )
}

/** How much of a lesson or guide is read. `null` if nothing, or if there is no such lesson. */
function useChapterStatus(name: string) {
  const { t, i18n } = useTranslation()
  const finished = useFinishedChapters()
  const chapters = getLesson(name, i18n.language)?.chapters ?? []
  const done = chapters.filter(({ id }) => finished?.has(chapterId(name, id))).length
  if (!done) return null
  return done === chapters.length ? t('learn.done') : t('learn.progress', { percent: Math.round((100 * done) / chapters.length) })
}

function MethodRow({ type, method }: { type: PieceType; method: MethodId }) {
  const { t, i18n } = useTranslation()
  const [{ active }] = useUserSettings()
  const id = `${type}/${method}`
  const status = useChapterStatus(id)
  const lesson = getLesson(id, i18n.language)
  const row = 'flex min-h-15 items-center gap-2.5 px-4 py-2.5'

  const content = (
    <>
      <span className="flex flex-1 flex-col">
        <span className="font-semibold">{longMethodName(type, method)}</span>
        <span className="text-[13px] text-muted">{lesson ? (status ?? t('learn.notStarted')) : t('common.comingSoon')}</span>
      </span>
      {active[type] === method && (
        <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-on-accent">{t('learn.active')}</span>
      )}
    </>
  )
  if (!lesson) return <div className={row}>{content}</div>
  return (
    <Link to={`/learn/${id}`} className={`${row} -outline-offset-2`}>
      {content}
      <Icon name="forward" size={16} />
    </Link>
  )
}

export function NotationPage() {
  const { t, i18n } = useTranslation()
  return (
    <Page title={t('learn.notation')} back="/learn">
      {getLesson('notation', i18n.language)!.chapters.map(({ id, title, blocks }) => (
        <section key={id} className="flex flex-col gap-2">
          <h2 className="text-[13px] font-semibold text-muted">{title}</h2>
          <Blocks blocks={blocks} type="edge" />
        </section>
      ))}
    </Page>
  )
}
