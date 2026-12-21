import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { primaryButton, Row, secondaryButton, Section, SegmentedControl, SwitchRow } from '../components/controls.tsx'
import { SPEFFZ } from '../cube'
import { download } from '../data/download.ts'
import { db } from '../data/db.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { decodeText, previewImport, toCsv, type Preview } from './csv.ts'
import { savePairs, usePairs } from './pairs.ts'

/** Long lists would only slow the page down. */
const SHOWN_ROWS = 100

export function ImportPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [{ letters }] = useUserSettings()
  const pairs = usePairs()
  const [text, setText] = useState('')
  const [uses, setUses] = useState<'speffz' | 'own'>('own')
  const [overwrite, setOverwrite] = useState(true)
  const [hasFailed, setFailed] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const preview = useMemo(
    () => (pairs && text.trim() ? previewImport(text, letters, uses, pairs) : null),
    [text, letters, uses, pairs],
  )
  const rows = preview ? [...preview.added, ...(overwrite ? preview.changed : [])] : []

  const apply = async () => {
    try {
      await savePairs(db, rows)
      void navigate('/pairs')
    } catch {
      setFailed(true)
    }
  }

  return (
    <Page title={t('import.title')} back="/pairs">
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
          placeholder={'AB abbey\nBK, book, a heavy one'}
          onChange={(event) => setText(event.target.value)}
          className="w-full rounded-button border border-border bg-surface px-4 py-3 font-mono text-base placeholder:text-muted"
        />
        <button type="button" className={secondaryButton} onClick={() => file.current!.click()}>
          {t('import.chooseFile')}
        </button>
        <input
          ref={file}
          type="file"
          accept=".csv,.txt,text/csv,text/plain"
          aria-label={t('import.chooseFile')}
          hidden
          onChange={(event) => {
            void event.target.files?.[0]?.arrayBuffer().then((bytes) => setText(decodeText(bytes)), () => setFailed(true))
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

      {preview && <PreviewDetails preview={preview} overwrite={overwrite} onOverwrite={setOverwrite} />}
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
    </Page>
  )
}

function PreviewDetails({ preview, overwrite, onOverwrite }: { preview: Preview; overwrite: boolean; onOverwrite: (on: boolean) => void }) {
  const { t } = useTranslation()
  const { added, changed, unchanged, problems } = preview
  const counts = [
    { name: t('import.new'), count: added.length, colour: 'text-accent-text' },
    { name: t('import.changed'), count: changed.length, colour: '' },
    { name: t('import.problems'), count: problems.length, colour: problems.length ? 'text-danger' : '' },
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
      </div>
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
