import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { toDisplay, type PieceType } from '../cube'
import { letterToSolve, type CaseSet } from '../methods/cases.ts'
import { useUserSettings } from '../settings/store.ts'

/** In pairs, with the letters marked that are new. */
export function Memo({ memo, before }: { memo: string; before: number }) {
  const [{ letters }] = useUserSettings()
  if (!memo) return '–'
  return [...toDisplay(memo, letters)].map((letter, index) => (
    <span key={index}>
      {index > 0 && index % 2 === 0 && ' '}
      {index < before ? letter : <mark className="rounded bg-accent px-1 text-on-accent">{letter}</mark>}
    </span>
  ))
}

/** The memo as it is solved, with the letters marked that change places in the second target of a pair. */
export function AdjustedMemo({ memo, set }: { memo: string; set: CaseSet }) {
  const [{ letters }] = useUserSettings()
  return [...memo].map((letter, index) => {
    const solved = letterToSolve(set, letter, index)
    const text = toDisplay(solved, letters)
    return (
      <Fragment key={index}>
        {index > 0 && index % 2 === 0 && ' '}
        {solved === letter ? text : <mark className="rounded bg-accent px-1 text-on-accent">{text}</mark>}
      </Fragment>
    )
  })
}

const ADJUSTED_LABELS = { edge: 'learn.adjusted', corner: 'learn.adjusted', xcenter: 'learn.adjustedXcenters', tcenter: 'learn.adjustedTcenters', wing: 'learn.adjustedWings' } as const

export function AdjustedLabel({ type }: { type: PieceType }) {
  const { t } = useTranslation()
  return t(ADJUSTED_LABELS[type])
}
