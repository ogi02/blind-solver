// The alg trainer: the sets, and the choice before the drill of 3-style (letters) and Orozco (1st or 2nd target).
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router'
import { Chips, primaryButton, Section, SegmentedControl } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { METHODS, toDisplay, type PieceType } from '../cube'
import { findCaseSet, useCaseSet, type CaseSet, type Overrides } from '../methods/cases.ts'
import { LoadingCases } from '../methods/LoadingCases.tsx'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { PieceGroups } from '../settings/PieceGroups.tsx'
import { ALL_PIECE_TYPES } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { usePlaceState } from '../shell/usePlace.ts'
import { choicePath, drillPath, readChoice, setPath } from './address.ts'
import { chooseCases, trainCases, type Choice, type TargetChoice } from './deck.ts'
import { useSetName } from './names.ts'

export function TrainPage() {
  const { t } = useTranslation()
  const [{ learning }] = useUserSettings()
  const [show, setShow] = usePlaceState<'learning' | 'all'>('show', 'learning')
  const name = useSetName()
  const setsOf = (type: PieceType) =>
    METHODS[type].filter(({ id }) => show === 'all' || learning[type].includes(id)).flatMap(({ id }) => findCaseSet(type, id) ?? [])
  const types = ALL_PIECE_TYPES.filter((type) => setsOf(type).length > 0)
  return (
    <Page
      title={t('pages.train.title')}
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
      <p className="text-muted">{t('pages.train.text')}</p>
      <PieceGroups types={types}>
        {(type) => (
          <ul className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
            {setsOf(type).map((set) => (
              <li key={set.id}>
                <Link to={setPath(set)} className="flex min-h-15 items-center gap-3 px-4 py-2.5 -outline-offset-2">
                  <span className="flex flex-1 flex-col">
                    <span className="font-semibold">{name(set)}</span>
                    {set.byPair && <span className="text-[13px] text-muted">{t('train.chooseHint')}</span>}
                  </span>
                  <Icon name="forward" size={16} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PieceGroups>
    </Page>
  )
}

/** What to drill, for the sets that have a choice. */
export function ChoicePage({ method }: { method: string }) {
  const { type = '' } = useParams()
  const set = useCaseSet(type, method)
  const found = findCaseSet(type, method)
  const name = useSetName()
  if (!found) return <NotFoundPage />
  return (
    <Page title={name(found)} back="/train">
      {!set ? <LoadingCases set={found} /> : set.byPair ? <ChooseLetters set={set} /> : <ChooseTarget set={set} />}
    </Page>
  )
}

const NO_OVERRIDES: Overrides = new Map()

/** Puts a choice into the address, so that a reload keeps it. */
function useChange(set: CaseSet) {
  const [, setParams] = useSearchParams()
  return (choice: Choice) => {
    const [, search = ''] = choicePath(set, choice).split('?')
    setParams(search, { replace: true, preventScrollReset: true, flushSync: true })
  }
}

/** The 1st or 2nd targets of the pairs, or both. */
function ChooseTarget({ set }: { set: CaseSet }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const change = useChange(set)
  const choice = readChoice(set, params)
  return (
    <>
      <Chips<TargetChoice>
        label={t('train.targets')}
        options={[
          { value: 'first', label: t('train.first') },
          { value: 'second', label: t('train.second') },
          { value: 'both', label: t('train.both') },
        ]}
        value={choice.target}
        onChange={(target) => change({ ...choice, target })}
      />
      <Link to={drillPath(set, choice)} className={primaryButton}>
        {t('train.startDrill')}
      </Link>
    </>
  )
}

/** Which first and second letters of the pairs. */
function ChooseLetters({ set }: { set: CaseSet }) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const [params] = useSearchParams()
  const setChoice = useChange(set)
  // Which cases there are does not depend on the user's own algs.
  const cases = useMemo(() => trainCases(set, NO_OVERRIDES), [set])
  const options = useMemo(() => {
    const byDisplay = (a: string, b: string) => (toDisplay(a, letters) < toDisplay(b, letters) ? -1 : 1)
    const at = (index: number) => [...new Set(cases.flatMap((item) => item.letters[index] ?? []))].sort(byDisplay)
    return { first: at(0), second: at(1) }
  }, [cases, letters])
  const asked = readChoice(set, params)
  // A letter of the buffer in the address chooses nothing.
  const choice: Choice = {
    ...asked,
    first: options.first.includes(asked.first) ? asked.first : '',
    second: options.second.includes(asked.second) ? asked.second : '',
  }
  const count = chooseCases(cases, choice).length

  const letterRow = (field: 'first' | 'second') => (
    <div className="flex min-h-13 items-center gap-3 px-3.5 py-2">
      <label htmlFor={field} className="flex-1">
        {t(`drill.${field}`)}
      </label>
      <select
        id={field}
        value={choice[field]}
        onChange={(event) => setChoice({ ...choice, [field]: event.target.value })}
        className="h-11 rounded-chip border border-border bg-surface px-3 font-mono text-base"
      >
        <option value="">{t('drill.any')}</option>
        {options[field].map((letter) => (
          <option key={letter} value={letter}>
            {toDisplay(letter, letters)}
          </option>
        ))}
      </select>
    </div>
  )
  return (
    <>
      <Section title={t('train.which')}>
        {letterRow('first')}
        {letterRow('second')}
      </Section>
      <div aria-live="polite" className="flex flex-col">
        {count > 0 ? (
          <Link to={drillPath(set, choice)} className={primaryButton}>
            {t('train.start', { count })}
          </Link>
        ) : (
          <p className="py-3 text-center text-muted">{t('train.none')}</p>
        )}
      </div>
    </>
  )
}
