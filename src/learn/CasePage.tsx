import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams, useSearchParams } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { DiscardQuestion } from '../components/DiscardQuestion.tsx'
import { AlgError, displayAlg, formatAlg, invert, stickerName, toDisplay } from '../cube'
import { db } from '../data/db.ts'
import { useStorageFailed } from '../data/live.ts'
import {
  checkAlg,
  defaultAlg,
  findCaseSet,
  useCaseSet,
  overrideId,
  revertOverride,
  saveOverride,
  useOverrides,
  wholeAlg,
  writtenOut,
  type CaseAlg,
  type CaseSet,
} from '../methods/cases.ts'
import { LoadingCasesPage } from '../methods/LoadingCases.tsx'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { AlgPicture } from '../picture/AlgPicture.tsx'
import { caseSteps } from '../picture/algSteps.ts'
import { longMethodName } from '../settings/labels.ts'
import { useUserSettings } from '../settings/store.ts'
import { useOrigin } from '../shell/origin.ts'
import { BackLink, Page } from '../shell/Page.tsx'
import { PlaceScope } from '../shell/PlaceScope.tsx'
import { useGoBack, useTellOpened } from '../shell/usePlace.ts'
import { Alg } from './Blocks.tsx'
import { LESSON_TYPES, pathOf, type LessonStep } from './path.ts'

const MAX_ALG = 300
/** The chapter and what was typed to find a pair stay in the address, so that the lesson opens there again. */
const algsAddress = (lesson: string, params: URLSearchParams) => {
  const pair = params.get('pair')
  return `${lesson}?${new URLSearchParams({ view: 'algs', chapter: params.get('chapter') ?? '', ...(pair && { pair }) })}`
}
const backTo = (letters: string, { from, backState }: ReturnType<typeof useOrigin>) => ({ opened: letters, keepFocus: true, from, backState })

/** One target: its alg, and a field for the user's own. `step` is the lesson of the learning path that it was opened from. */
export function CasePage({ step }: { step?: LessonStep }) {
  const { letters = '', ...address } = useParams()
  const type = step ? LESSON_TYPES[step] : (address.type ?? '')
  const method = step ? 'op' : (address.method ?? '')
  const set = useCaseSet(type, method)
  const lesson = step ? pathOf(step) : `/learn/${type}/${method}`
  useTellOpened(lesson, letters)
  if (set === undefined) return <LoadingCasesPage set={findCaseSet(type, method)!} />
  if (!set || !Object.hasOwn(set.cases, letters)) return <NotFoundPage />
  return <Case set={set} letters={letters} lesson={lesson} />
}

/** `lesson` is its address. */
function Case({ set, letters, lesson }: { set: CaseSet; letters: string; lesson: string }) {
  const { t } = useTranslation()
  const [{ letters: scheme, showAdjustedLetters }] = useUserSettings()
  const overrides = useOverrides(set)
  // If the storage cannot be read, the page says so, and the app's algs are still of use.
  const isKnown = useStorageFailed() || overrides !== null
  const [params] = useSearchParams()
  const origin = useOrigin()
  const name = toDisplay(letters, scheme)
  const list = algsAddress(lesson, params)
  const own = overrides?.get(overrideId(set, letters)) ?? null
  const used = own ?? defaultAlg(set, letters)
  const picture = overrides && caseSteps(set, letters, used)
  const partner = showAdjustedLetters && set.secondTarget?.[letters]
  return (
    <Page title={t('learn.case', { letters: name })} back={list} backState={backTo(letters, origin)} actions={overrides && <ToField />}>
      <div className="flex items-center gap-4">
        <span aria-hidden="true" className="font-mono text-[56px] leading-none font-bold">
          {name}
        </span>
        <span className="text-[13px] text-muted">
          {longMethodName(set.type, set.method)}, {t(`pieces.${set.type}`)}
          <br />
          {[...letters].map((letter) => stickerName(set.size, set.type, letter)).join(' → ')}
        </span>
      </div>
      <section className="flex flex-col gap-1 rounded-card border border-border bg-surface px-4 py-3.5">
        <h2 className="text-[13px] text-muted">{t('learn.default')}</h2>
        <AlgText set={set} alg={defaultAlg(set, letters)} />
      </section>
      {picture && (
        <section className="flex flex-col gap-3 rounded-card border border-border bg-surface px-3 py-3.5">
          <h2 className="px-1 text-[13px] text-muted">{t(own ? 'algPicture.headingOwn' : 'algPicture.heading')}</h2>
          {/* Another alg starts at its first step. */}
          <PlaceScope key={`${letters} ${used.isSetup} ${used.text}`} name={`${used.isSetup} ${used.text}`}>
            <AlgPicture picture={picture} />
          </PlaceScope>
        </section>
      )}
      {isKnown && set.swap?.isInterchange && letters !== 'B' && <Backwards set={set} alg={own ?? defaultAlg(set, letters)} />}
      {isKnown && partner && (
        <section className="flex flex-col gap-1 rounded-card border border-border bg-surface px-4 py-3.5">
          <h2 className="text-[13px] text-muted">{t('learn.second', { letter: toDisplay(partner, scheme) })}</h2>
          <AlgText set={set} alg={overrides?.get(overrideId(set, partner)) ?? defaultAlg(set, partner)} />
        </section>
      )}
      {/* The field shows the saved alg, so it waits for it. */}
      {overrides && <OwnAlg key={overrideId(set, letters)} set={set} letters={letters} name={name} own={own} list={list} />}
    </Page>
  )
}

/** To the field for the user's own alg, which is at the end. */
function ToField() {
  const { t } = useTranslation()
  return (
    <a
      href="#alg"
      onClick={(event) => {
        // Not a new entry in the history.
        event.preventDefault()
        const field = document.getElementById('alg')
        field?.focus({ preventScroll: true })
        field?.scrollIntoView({ block: 'center' })
      }}
      className="flex min-h-11 shrink-0 items-center rounded-chip px-2 text-sm font-semibold text-accent-text"
    >
      {t('learn.yours')}
    </a>
  )
}

/** The second target of a pair, which is the whole alg backwards. */
function Backwards({ set, alg }: { set: CaseSet; alg: CaseAlg }) {
  const { t } = useTranslation()
  return (
    <section className="flex flex-col gap-1 rounded-card border border-border bg-surface px-4 py-3.5">
      <h2 className="text-[13px] text-muted">{t('learn.secondBackwards')}</h2>
      <p className="font-semibold">
        <Alg size={set.size}>{formatAlg(invert(wholeAlg(set, alg)), set.size)}</Alg>
      </p>
    </section>
  )
}

/** As it is written, and then every move of it. */
function AlgText({ set, alg }: { set: CaseSet; alg: CaseAlg }) {
  const { t } = useTranslation()
  // In the stored form, like the alg: `Alg` shows both in the user's slice style.
  const moves = writtenOut(set, alg)
  return (
    <>
      <p className="text-lg font-semibold">{alg.text ? <Alg size={set.size}>{alg.text}</Alg> : t(set.swap?.isInterchange ? 'learn.noInsert' : 'learn.noSetup')}</p>
      {alg.isSetup && set.swap && alg.text && (
        <p className="text-[13px] text-muted">{t(set.swap.isInterchange ? 'learn.insertHint' : 'learn.setupHint', { name: set.swap.name })}</p>
      )}
      {moves !== alg.text && (
        <p className="text-sm text-muted">
          <Alg size={set.size}>{moves}</Alg>
        </p>
      )}
    </>
  )
}

type OwnAlgProps = { set: CaseSet; letters: string; name: string; own: CaseAlg | null; list: string }

function OwnAlg({ set, letters, name, own, list }: OwnAlgProps) {
  const { t } = useTranslation()
  const goBack = useGoBack()
  const origin = useOrigin()
  const [{ sliceStyle }] = useUserSettings()
  // In the user's slice style; checkAlg stores it in r style again.
  const saved = own ? displayAlg(own.text, set.size, sliceStyle) : ''
  /** `null` while it is the saved one, which a sync can change. What was typed stays. */
  const [typed, setTyped] = useState<string | null>(null)
  const text = typed ?? saved
  const mayLeave = useRef(false)
  const [hasFailed, setFailed] = useState(false)
  const checked = checkAlg(set, letters, text)
  const isDefault = 'alg' in checked && checked.alg.text === defaultAlg(set, letters).text
  // The saved one, written another way, such as "Lw" for "l", is no change.
  const isSaved = text.trim() === saved.trim() || ('alg' in checked && checked.alg.text === own?.text)
  const canSave = text.trim() !== '' && 'alg' in checked && !isDefault

  const message = () => {
    if (!text.trim()) return null
    if ('alg' in checked) {
      if (isDefault) return t('learn.same')
      return checked.alg.isSetup
        ? t(set.swap?.isInterchange ? 'learn.rightInsert' : 'learn.rightSetup', { letters: name, name: set.swap?.name })
        : t('learn.right', { letters: name })
    }
    if (!(checked.error instanceof AlgError)) return t('learn.wrong', { letters: name })
    // The whole word around the place, so that "Rx2" and not only "x" is shown.
    const { code, position } = checked.error
    const found = /^[^\s[\](),:;]+/.exec(text.slice(position))?.[0] ?? text.charAt(position)
    return t(`learn.errors.${code}`, { found })
  }
  const back = () => goBack(list, { state: backTo(letters, origin) })
  const change = (work: Promise<unknown>) =>
    void work.then(
      () => {
        mayLeave.current = true
        back()
      },
      () => setFailed(true),
    )

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSave) change(saveOverride(db, set, letters, checked.alg))
      }}
    >
      <label htmlFor="alg" className="text-[13px] font-semibold text-muted">
        {t('learn.yours')}
      </label>
      <textarea
        id="alg"
        rows={2}
        maxLength={MAX_ALG}
        value={text}
        onChange={(event) => setTyped(event.target.value === saved ? null : event.target.value)}
        lang="en"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-describedby="alg-hint alg-message"
        className="rounded-button border-[1.5px] border-border bg-surface px-3.5 py-3 font-mono text-base"
      />
      <p id="alg-hint" className="text-xs text-muted">
        {set.swap && !set.special?.includes(letters) ? t(set.swap.isInterchange ? 'learn.yoursHintInsert' : 'learn.yoursHintSetup', { name: set.swap.name }) : t('learn.yoursHint')}
        {set.leaves && ` ${t('learn.leavesHint', { name: set.leaves })}`}
      </p>
      <p id="alg-message" role="status" className={`min-h-6 text-sm ${'alg' in checked ? 'text-accent-text' : 'text-danger'}`}>
        {message()}
      </p>
      {hasFailed && (
        <p role="alert" className="text-sm text-danger">
          {t('pairs.failed')}
        </p>
      )}
      {own?.source && (
        <p className="text-xs text-muted">{own.source.from === 'file' ? t('sheet.fromFile', { name: own.source.name }) : t('sheet.fromPaste')}</p>
      )}
      {own && (
        <button
          type="button"
          onClick={() => change(revertOverride(db, set, letters))}
          className="min-h-11 self-start text-sm font-semibold text-accent-text"
        >
          {t('learn.revert')}
        </button>
      )}
      <div className="mt-2 flex gap-2.5 *:flex-1 *:last:flex-2">
        <BackLink
          to={list}
          state={backTo(letters, origin)}
          // Whoever cancels means it. With a key pressed the page stays, next to a new tab.
          onClick={(event) => (mayLeave.current = !(event.ctrlKey || event.metaKey || event.shiftKey))}
          className={secondaryButton}
        >
          {t('common.cancel')}
        </BackLink>
        <button type="submit" disabled={!canSave} className={`${primaryButton} disabled:bg-surface-2 disabled:text-muted`}>
          {t('pairs.save')}
        </button>
      </div>
      <DiscardQuestion isChanged={!isSaved} mayLeave={mayLeave} text={t('pairs.unsavedText', { pair: name })} />
    </form>
  )
}
