import { useDeferredValue, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { primaryButton, Row, secondaryButton, Section, SegmentedControl } from '../components/controls.tsx'
import { DiscardQuestion } from '../components/DiscardQuestion.tsx'
import { METHODS, SPEFFZ, stickerName, toDisplay } from '../cube'
import { db } from '../data/db.ts'
import { setLastImport } from '../data/lastImport.ts'
import { LoadingCases } from '../methods/LoadingCases.tsx'
import { findCaseSet, saveImported, useCaseSet, useOverrides, type CaseSet, type Overrides } from '../methods/cases.ts'
import { previewSheet, sheetSource, type SheetChange, type SheetIssue, type SheetLetters, type SheetPreview } from '../methods/commSheet.ts'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { decodeText } from '../pairs/csv.ts'
import { longMethodName } from '../settings/labels.ts'
import { useUserSettings } from '../settings/store.ts'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { Alg } from './Blocks.tsx'

/** Long lists would only slow the page down. */
const SHOWN_ROWS = 100

/** A comm sheet for a pair set: pasted or from a file, checked, previewed and saved as own algs (#12). */
export function CommImportPage() {
  const { type = '', method = '' } = useParams()
  const set = findCaseSet(type, method)
  return set?.byPair ? <ImportOf set={set} /> : <NotFoundPage />
}

function ImportOf({ set }: { set: CaseSet }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const { from } = useOrigin()
  const loaded = useCaseSet(set.type, set.method)
  const overrides = useOverrides(set)
  const back = `/learn/${set.id}?${new URLSearchParams({ view: 'algs', chapter: params.get('chapter') ?? '' })}`
  return (
    <Page title={t('sheet.title', { pieces: `${longMethodName(set.type, set.method)} ${t(`pieces.${set.type}`).toLowerCase()}` })} back={back} backState={{ from }}>
      {/* Waits for the user's algs, which the preview compares with. */}
      {!loaded ? <LoadingCases set={set} /> : overrides && <SheetImport set={loaded} overrides={overrides} back={back} />}
    </Page>
  )
}

/** `back` is the address of the list. */
function SheetImport({ set, overrides, back }: { set: CaseSet; overrides: Overrides; back: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { from } = useOrigin()
  const [{ letters }] = useUserSettings()
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [uses, setUses] = useState<SheetLetters>('own')
  const [transposed, setTransposed] = useState(false)
  const [replaceAll, setReplaceAll] = useState<'all' | 'kept'>('all')
  const [hasFailed, setFailed] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  // Checking hundreds of algs takes a moment on a phone: typing does not wait for it.
  const checkedText = useDeferredValue(text)
  const preview = useMemo(
    () => (checkedText.trim() ? previewSheet(set, checkedText, { uses, own: letters, transposed, overrides }) : null),
    [set, checkedText, uses, letters, transposed, overrides],
  )
  const changes = preview ? [...preview.added, ...(replaceAll === 'all' ? preview.changed : [])] : []
  const buffer = METHODS[set.type].find(({ id }) => id === set.method)!.buffer
  const bufferName = `${stickerName(set.size, set.type, buffer)} (${toDisplay(buffer, letters)})`

  const mayLeave = useRef(false)
  const isSaving = useRef(false)
  const isAllSame =
    preview !== null && checkedText === text && preview.unchanged > 0 && !preview.added.length && !preview.changed.length && !preview.leftOut

  const startOver = () => {
    setFileName(null)
    setTransposed(false)
  }
  const apply = async () => {
    // A second tap would import again, and take away the way back.
    if (!preview || isSaving.current) return
    isSaving.current = true
    try {
      const undo = await saveImported(db, set, changes, sheetSource(fileName))
      setLastImport({ target: set.id, count: changes.length, leftOut: preview.leftOut }, undo)
      mayLeave.current = true
      void navigate(back, { state: { keepFocus: true, from } })
    } catch {
      isSaving.current = false
      setFailed(true)
    }
  }

  return (
    <>
      <p className="max-w-prose text-sm leading-6 text-muted">{t('sheet.intro', { buffer: bufferName })}</p>
      <div className="flex flex-col gap-2">
        <label htmlFor="sheet" className="text-sm font-medium">
          {t('sheet.paste')}
        </label>
        <textarea
          id="sheet"
          rows={6}
          value={text}
          lang="en"
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          aria-describedby="sheet-hint"
          placeholder={"AB, [R' D R, U]\nAD: [U: [R' D R, U2]]"}
          onChange={(event) => {
            setText(event.target.value)
            if (!event.target.value.trim()) startOver()
          }}
          onPaste={(event) => {
            // Another sheet instead of this one.
            const field = event.currentTarget
            if (field.selectionStart === 0 && field.selectionEnd === field.value.length) startOver()
          }}
          className="w-full rounded-button border border-border bg-surface px-4 py-3 font-mono text-base placeholder:text-muted"
        />
        <p id="sheet-hint" className="text-xs text-muted">
          {t('sheet.hint')}
        </p>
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
            const chosen = event.target.files?.[0]
            if (chosen)
              void chosen.arrayBuffer().then(
                (bytes) => {
                  startOver()
                  setText(decodeText(bytes))
                  setFileName(chosen.name)
                },
                () => setFailed(true),
              )
            event.target.value = ''
          }}
        />
      </div>

      {letters !== SPEFFZ && (
        <Section title={t('import.uses')} note={t('sheet.names')}>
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

      {/* Always there, so that screen readers hear what the sheet holds after every change. */}
      <div role="status" className="flex flex-col gap-3 empty:hidden">
        {preview && <Summary preview={preview} bufferName={bufferName} transposed={transposed} />}
      </div>
      {preview && (preview.looksTransposed || transposed) && (
        <button type="button" aria-pressed={transposed} className={secondaryButton} onClick={() => setTransposed(!transposed)}>
          {t('sheet.transpose')}
        </button>
      )}
      {preview && preview.changed.length > 0 && (
        <Section title={t('sheet.yours', { count: preview.changed.length })} note={t(replaceAll === 'all' ? 'sheet.allHint' : 'sheet.keptHint')}>
          <Row label={t('sheet.import')}>
            <SegmentedControl
              label={t('sheet.import')}
              options={[
                { value: 'all', label: t('sheet.all') },
                { value: 'kept', label: t('sheet.kept') },
              ]}
              value={replaceAll}
              onChange={setReplaceAll}
            />
          </Row>
        </Section>
      )}
      {preview && <Details preview={preview} />}
      {hasFailed && (
        <p role="alert" className="text-sm text-danger">
          {t('pairs.failed')}
        </p>
      )}
      {preview && (
        <div className="sticky bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] -mx-5 border-t border-surface-2 bg-bg px-5 py-3 lg:bottom-0">
          <button
            type="button"
            disabled={!changes.length}
            className={`${primaryButton} w-full disabled:cursor-default disabled:bg-surface-2 disabled:text-muted`}
            onClick={() => void apply()}
          >
            {t('sheet.apply', { count: changes.length })}
          </button>
        </div>
      )}
      <DiscardQuestion isChanged={text.trim() !== '' && !isAllSame} mayLeave={mayLeave} text={t('import.notImported')} />
    </>
  )
}

function Summary({ preview, bufferName, transposed }: { preview: SheetPreview; bufferName: string; transposed: boolean }) {
  const { t } = useTranslation()
  const { added, changed, unchanged, leftOut, looksTransposed, isOtherBuffer } = preview
  const counts = [
    { name: t('sheet.new'), count: added.length, colour: 'text-accent-text' },
    { name: t('sheet.replaces'), count: changed.length, colour: '' },
    { name: t('sheet.invalid'), count: leftOut, colour: leftOut ? 'text-danger' : '' },
  ]
  return (
    <>
      <dl className="grid grid-cols-3 gap-2">
        {counts.map(({ name, count, colour }) => (
          <div key={name} className="flex flex-col-reverse justify-end rounded-button border border-border bg-surface p-3">
            <dt className="text-xs text-muted">{name}</dt>
            <dd className={`text-2xl font-bold ${colour}`}>{count}</dd>
          </div>
        ))}
      </dl>
      {unchanged > 0 && <p className="text-[13px] text-muted">{t('sheet.unchanged', { count: unchanged })}</p>}
      {transposed && <p className="text-sm">{t('sheet.transposed')}</p>}
      {looksTransposed && <p className="text-sm font-semibold">{t('sheet.looksTransposed')}</p>}
      {isOtherBuffer && <p className="text-sm font-semibold text-danger">{t('sheet.otherBuffer', { buffer: bufferName })}</p>}
    </>
  )
}

function Details({ preview }: { preview: SheetPreview }) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const { added, changed, issues } = preview
  const change = ({ pair, text, before }: SheetChange) => (
    <span className="flex flex-col text-sm">
      <span className="font-mono font-bold">{toDisplay(pair, letters)}</span>
      <del className="text-muted">
        <Alg>{before}</Alg>
      </del>
      <ins className="font-semibold no-underline">
        <Alg>{text}</Alg>
      </ins>
    </span>
  )
  return (
    <>
      {issues.length > 0 && (
        <RowList title={t('sheet.invalid')} rows={issues}>
          {(issue) => <IssueRow issue={issue} />}
        </RowList>
      )}
      {changed.length > 0 && (
        <RowList title={t('sheet.replaces')} rows={changed}>
          {change}
        </RowList>
      )}
      {added.length > 0 && (
        <RowList title={t('sheet.new')} rows={added}>
          {change}
        </RowList>
      )}
    </>
  )
}

function IssueRow({ issue }: { issue: SheetIssue }) {
  const { t } = useTranslation()
  const reason = issue.reason === 'syntax' ? t(`learn.errors.${issue.code}`, { found: issue.found }) : t(`sheet.reasons.${issue.reason}`, { ...issue, letters: issue.at })
  return (
    <>
      <span className="flex gap-3 text-sm">
        <span className="font-mono font-bold">{issue.at}</span>
        {issue.count && <span className="shrink-0">{t('sheet.algs', { count: issue.count })}</span>}
        {issue.alg && <span className="min-w-0 truncate font-mono text-[13px]">{issue.alg}</span>}
      </span>
      <span className="block text-xs text-danger">{reason}</span>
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
