// How sets and cases are named.
import { useTranslation } from 'react-i18next'
import { toDisplay } from '../cube'
import type { CaseSet } from '../methods/cases.ts'
import { methodName, pieceHeading } from '../settings/labels.ts'
import { useUserSettings } from '../settings/store.ts'
import { hasTargetChoice, type TargetChoice, type TrainCase } from './deck.ts'

export function useSetName() {
  const { t } = useTranslation()
  return ({ type, method }: CaseSet) => `${methodName(type, method)} · ${pieceHeading(t, type)}`
}

/** The name of a case, in the user's letters if it has any, and what to say above and below it. */
export function useCaseName() {
  const { t } = useTranslation()
  const [{ letters: scheme }] = useUserSettings()
  return (set: CaseSet, { kind, letters, inPlace }: TrainCase, target: TargetChoice): { name: string; tag?: string; note?: string } => {
    const isEdge = set.type === 'edge'
    if (inPlace) {
      const [first, second] = inPlace.pieces
      return {
        name: t(isEdge ? 'train.flipPieces' : 'train.twistPieces', { first, second }),
        note: inPlace.turn && t(`train.${inPlace.turn}`, { first, second }),
      }
    }
    if (kind === 'parity') {
      return { name: set.closingTarget ? t('learn.oddTargets', { letter: toDisplay(set.closingTarget, scheme) }) : t('train.parity') }
    }
    const name = toDisplay(letters, scheme)
    if (kind === 'flip') return { name, tag: t(isEdge ? 'train.flip' : 'train.twist') }
    // Every card says which target it is, but only when both are drilled.
    if (hasTargetChoice(set)) return { name, tag: target === 'both' ? t(kind === 'second' ? 'train.second' : 'train.first') : undefined }
    return { name, tag: kind === 'second' ? t('train.second') : undefined }
  }
}
