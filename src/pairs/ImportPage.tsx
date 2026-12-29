import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { primaryButton, Row, secondaryButton, Section, SegmentedControl, SwitchRow } from '../components/controls.tsx'
import { DiscardQuestion } from '../components/DiscardQuestion.tsx'
import { SPEFFZ } from '../cube'
import { download } from '../data/download.ts'
import { db } from '../data/db.ts'
import { setLastImport } from '../data/lastImport.ts'
import { useReviews } from '../review/logs.ts'
import { countStartingOver } from '../review/pairCards.ts'
import { useUserSettings } from '../settings/store.ts'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { decodeText, previewImport, toCsv, type GridProblem, type LettersUsed, type Preview } from './csv.ts'
import { importPairs, usePairs } from './pairs.ts'

/** Long lists would only slow the page down. */
const SHOWN_ROWS = 100

const LIST_EXAMPLE = 'AB abbey\nBK, book, a heavy one'
const GRID_EXAMPLE = '    A     B\nA   -     abbey\nB   bait  -'

export function ImportPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { from } = useOrigin()
  const [{ letters, cards }] = useUserSettings()
  const pairs = usePairs()
  const reviews = useReviews()
  const [text, setText] = useState('')
  const [uses, setUses] = useState<LettersUsed>('own')
  const [isSwapped, setSwapped] = useState(false)
  const [overwrite, setOverwrite] = useState(true)
  const [hasFailed, setFailed] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const mayLeave = useRef(false)
  const isSaving = useRef(false)
  // Waits for the reviews too: people know which flashcards start over before they import.
  const preview = useMemo(
    () => (pairs && reviews && text.trim() ? previewImport(text, letters, uses, pairs, isSwapped) : null),
    [text, letters, uses, pairs, reviews, isSwapped],
  )
  const startOver = useMemo(
    () => (pairs && reviews && preview && overwrite ? countStartingOver(pairs, preview.changed, { letters, cards }, reviews) : 0),
    [pairs, reviews, preview, overwrite, letters, cards],
  )
  const rows = preview ? [...preview.added, ...(overwrite ? preview.changed : [])] : []
  const isAllSame = preview !== null && preview.unchanged > 0 && !preview.added.length && !preview.changed.length && !preview.leftOut

  /** Another list instead of this one. */
  const reset = () => setSwapped(false)
  const apply = async () => {
    // A second tap would import again, and take away the way back.
    if (!preview || isSaving.current) return
    isSaving.current = true
    try {
      const undo = await importPairs(db, rows)
      setLastImport({ target: 'pairs', count: rows.length, leftOut: preview.leftOut }, undo)
      mayLeave.current = true
      void navigate('/pairs')
    } catch {
      isSaving.current = false
      setFailed(true)
    }
  }

  return (
    <Page title={t('import.title')} back={from ?? '/pairs'}>
      <div className="flex flex-col gap-2">
        <label htmlFor="rows" className="text-sm font-medium">
          {t('import.paste')}
        </label>
        <textarea
          id="rows"
          rows={5}
          value={text}
          spellCheck={false}
          autoCapitalize="none"
          aria-describedby="rows-hint"
          onChange={(event) => {
            setText(event.target.value)
            if (!event.target.value.trim()) reset()
          }}
          onPaste={(event) => {
            const field = event.currentTarget
            if (field.selectionStart === 0 && field.selectionEnd === field.value.length) reset()
          }}
          className="w-full rounded-button border border-border bg-surface px-4 py-3 font-mono text-base"
        />
        {/* Makes room for the preview. */}
        {!preview && (
          <div id="rows-hint" className="grid gap-2 text-xs text-muted sm:grid-cols-2">
            {[
              { form: t('import.listForm'), example: LIST_EXAMPLE },
              { form: t('import.gridForm'), example: GRID_EXAMPLE },
            ].map(({ form, example }) => (
              <div key={example}>
                <p>{form}</p>
                <pre className="mt-1 font-mono leading-5">{example}</pre>
              </div>
            ))}
          </div>
        )}
        <button type="button" className={secondaryButton} onClick={() => file.current!.click()}>
          {t('import.chooseFile')}
        </button>
        <input
          ref={file}
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values"
          aria-label={t('import.chooseFile')}
          hidden
          onChange={(event) => {
            void event.target.files?.[0]?.arrayBuffer().then(
              (bytes) => {
                reset()
                setText(decodeText(bytes))
              },
              () => setFailed(true),
            )
            event.target.value = ''
          }}
        />
      </div>

      {letters !== SPEFFZ && (
        <Section title={t('import.uses')}>
          <Row label={t('settings.letters')}>
            <SegmentedControl
              label={t('import.uses')}
              options={[
                { value: 'own', label: t('import.own') },
                { value: 'speffz', label: 'Speffz' },
              ]}
              value={uses}
              onChange={setUses}
            />
          </Row>
        </Section>
      )}

      {preview && (
        <PreviewDetails
          preview={preview}
          overwrite={overwrite}
          onOverwrite={setOverwrite}
          startOver={startOver}
          isSwapped={isSwapped}
          onSwap={() => setSwapped(!isSwapped)}
        />
      )}
      {hasFailed && (
        <p role="alert" className="text-sm text-danger">
          {t('pairs.failed')}
        </p>
      )}
      {preview && (
        <div className="sticky bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] -mx-5 border-t border-surface-2 bg-bg px-5 py-3 lg:bottom-0">
          <button
            type="button"
            disabled={!rows.length}
            className={`${primaryButton} w-full disabled:cursor-default disabled:bg-surface-2 disabled:text-muted`}
            onClick={() => void apply()}
          >
            {t('import.apply', { count: rows.length })}
          </button>
        </div>
      )}

      {!preview && (
        <Section title={t('import.export')} note={t('import.exportHint')}>
          <button
            type="button"
            disabled={!pairs?.size}
            className="flex min-h-13 w-full items-center px-3.5 text-left -outline-offset-2 disabled:cursor-default disabled:text-muted"
            onClick={() => pairs && download(toCsv(pairs), 'text/csv', 'letter-pairs.csv')}
          >
            {t('import.download')}
          </button>
        </Section>
      )}
      <DiscardQuestion isChanged={text.trim() !== '' && !isAllSame} mayLeave={mayLeave} text={t('import.notImported')} />
    </Page>
  )
}

type PreviewDetailsProps = {
  preview: Preview
  overwrite: boolean
  onOverwrite: (on: boolean) => void
  /** The number of flashcards. */
  startOver: number
  isSwapped: boolean
  onSwap: () => void
}

function PreviewDetails({ preview, overwrite, onOverwrite, startOver, isSwapped, onSwap }: PreviewDetailsProps) {
  const { t } = useTranslation()
  const { added, changed, unchanged, problems, leftOut, grid } = preview
  const counts = [
    { name: t('import.new'), count: added.length, colour: 'text-accent-text' },
    { name: t('import.changed'), count: changed.length, colour: '' },
    { name: t('import.problems'), count: leftOut, colour: leftOut ? 'text-danger' : '' },
  ]
  return (
    <>
      <div role="status">
        <dl className="grid grid-cols-3 gap-2">
          {counts.map(({ name, count, colour }) => (
            <div key={name} className="flex flex-col-reverse justify-end rounded-button border border-border bg-surface p-3">
              <dt className="text-xs text-muted">{name}</dt>
              <dd className={`text-2xl font-bold ${colour}`}>{count}</dd>
            </div>
          ))}
        </dl>
        {unchanged > 0 && <p className="mt-2 text-[13px] text-muted">{t('import.unchanged', { count: unchanged })}</p>}
        {startOver > 0 && <p className="mt-2 text-sm font-semibold">{t('import.startOver', { count: startOver })}</p>}
        {grid && (
          <p className="mt-2 text-sm wrap-anywhere">
            {t('import.grid')} {grid.example && t('import.example', grid.example)}
          </p>
        )}
      </div>
      {grid && (
        <button type="button" aria-pressed={isSwapped} className={secondaryButton} onClick={onSwap}>
          {t('import.swap')}
        </button>
      )}
      {changed.length > 0 && (
        <>
          <div className="rounded-card border border-border bg-surface">
            <SwitchRow label={t('import.overwrite')} hint={t('import.overwriteHint')} checked={overwrite} onChange={onOverwrite} />
          </div>
          <RowList title={t('import.changed')} rows={changed}>
            {({ pair, word, note, before }) => (
              <span className="flex flex-wrap gap-x-3 text-sm">
                <span className="font-mono font-bold">{pair}</span>
                {before.word === word ? (
                  word
                ) : (
                  <>
                    <del className="text-muted">{before.word}</del>
                    <span aria-hidden="true" className="text-muted">
                      →
                    </span>
                    <ins className="font-semibold no-underline">{word}</ins>
                  </>
                )}
                {before.note !== note && <span className="text-muted">({t('import.noteChanges')})</span>}
              </span>
            )}
          </RowList>
        </>
      )}
      {problems.length > 0 && (
        <RowList title={t('import.problems')} rows={problems}>
          {(problem) => (
            <>
              <span className="block truncate font-mono text-[13px]">{problem.line}</span>
              <span className="block text-xs text-danger">{t(`import.reasons.${problem.reason}`, { ...problem })}</span>
            </>
          )}
        </RowList>
      )}
      {grid && grid.problems.length > 0 && (
        <RowList title={t('import.problems')} rows={grid.problems}>
          {(problem) => <GridProblemRow problem={problem} />}
        </RowList>
      )}
      {added.length > 0 && (
        <RowList title={t('import.new')} rows={added}>
          {({ pair, word }) => (
            <span className="flex gap-3 text-sm">
              <span className="font-mono font-bold">{pair}</span>
              {word}
            </span>
          )}
        </RowList>
      )}
    </>
  )
}

function GridProblemRow({ problem }: { problem: GridProblem }) {
  const { t } = useTranslation()
  return (
    <>
      {'pair' in problem ? (
        <span className="flex gap-3 text-sm">
          <span className="shrink-0 font-mono font-bold">{problem.pair}</span>
          <span className="min-w-0 truncate">{problem.word}</span>
        </span>
      ) : 'at' in problem ? (
        <span className="block text-sm">{t(`import.${problem.line}`, { letter: problem.at, count: problem.count })} </span>
      ) : (
        <span className="block truncate text-sm">{problem.words.join(', ')}</span>
      )}
      <span className="block text-xs text-danger">
        {problem.reason === 'repeated' ? t('sheet.reasons.repeated', { letters: problem.pair }) : t(`import.reasons.${problem.reason}`, { ...problem })}
      </span>
    </>
  )
}

function RowList<T>({ title, rows, children }: { title: string; rows: T[]; children: (row: T) => ReactNode }) {
  const { t } = useTranslation()
  return (
    <Section title={title} note={rows.length > SHOWN_ROWS ? t('import.more', { count: rows.length - SHOWN_ROWS }) : undefined}>
      {rows.slice(0, SHOWN_ROWS).map((row, index) => (
        <div key={index} className="px-3.5 py-2.5 wrap-anywhere">
          {children(row)}
        </div>
      ))}
    </Section>
  )
}
