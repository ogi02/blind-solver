// The alg trainer: the sets, and for 3-style the choice of letters.
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router'
import { primaryButton, Section, SegmentedControl } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { METHODS, toDisplay, type PieceType } from '../cube'
import { findCaseSet, useCaseSet, type CaseSet, type Overrides } from '../methods/cases.ts'
import { LoadingCases } from '../methods/LoadingCases.tsx'
import { NotFoundPage } from '../pages/placeholders.tsx'
import { PieceGroups } from '../settings/PieceGroups.tsx'
import { ALL_PIECE_TYPES } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { choicePath, drillPath, readChoice, setPath } from './address.ts'
import { chooseCases, trainCases, type LetterChoice } from './deck.ts'
import { useSetName } from './names.ts'

export function TrainPage() {
  const { t } = useTranslation()
  const [{ learning }] = useUserSettings()
  const [show, setShow] = useState<'learning' | 'all'>('learning')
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

/** For sets of pairs: which first and second letters to drill. */
export function ChoicePage({ method }: { method: string }) {
  const { type = '' } = useParams()
  const set = useCaseSet(type, method)
  const found = findCaseSet(type, method)
  const name = useSetName()
  const { t } = useTranslation()
  if (!found) return <NotFoundPage />
  return (
    <Page title={name(found)} back="/train">
      {set ? <Choice set={set} /> : <LoadingCases set={found} />}
    </Page>
  )
}

const NO_OVERRIDES: Overrides = new Map()

function Choice({ set }: { set: CaseSet }) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const [params, setParams] = useSearchParams()
  // Which cases there are does not depend on the user's own algs.
  const cases = useMemo(() => trainCases(set, NO_OVERRIDES), [set])
  const options = useMemo(() => {
    const byDisplay = (a: string, b: string) => (toDisplay(a, letters) < toDisplay(b, letters) ? -1 : 1)
    const at = (index: number) => [...new Set(cases.flatMap((item) => item.letters[index] ?? []))].sort(byDisplay)
    return { first: at(0), second: at(1) }
  }, [cases, letters])
  const asked = readChoice(params)
  // A letter of the buffer in the address chooses nothing.
  const choice: LetterChoice = {
    first: options.first.includes(asked.first) ? asked.first : '',
    second: options.second.includes(asked.second) ? asked.second : '',
  }
  const count = chooseCases(cases, choice).length

  const change = (changes: Partial<LetterChoice>) => {
    const [, search = ''] = choicePath(set, { ...choice, ...changes }).split('?')
    setParams(search, { replace: true, preventScrollReset: true, flushSync: true })
  }
  const letterRow = (field: 'first' | 'second') => (
    <div className="flex min-h-13 items-center gap-3 px-3.5 py-2">
      <label htmlFor={field} className="flex-1">
        {t(`drill.${field}`)}
      </label>
      <select
        id={field}
        value={choice[field]}
        onChange={(event) => change({ [field]: event.target.value })}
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
