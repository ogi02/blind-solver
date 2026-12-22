// How cases are named: in the user's letters, with the positions if the setting is on.
import { useTranslation } from 'react-i18next'
import { stickerName, toDisplay } from '../cube'
import type { CaseSet } from '../methods/cases.ts'
import { useUserSettings } from '../settings/store.ts'
import { caseToken, type TrainCase } from './deck.ts'

/** The name of a case in the user's letters, with the positions if the setting is on. */
export function useCaseName() {
  const { t } = useTranslation()
  const [{ letters: scheme, showPositions }] = useUserSettings()
  return (item: TrainCase, { set }: { set: CaseSet }, withPositions = showPositions) => {
    if (item.kind === 'parity') return set.closingTarget ? t('learn.oddTargets', { letter: toDisplay(set.closingTarget, scheme) }) : t('train.parity')
    const parts = [...item.letters].map((letter) => {
      const shown = toDisplay(letter, scheme)
      return withPositions ? `${shown} (${stickerName(set.size, set.type, letter)})` : shown
    })
    return parts.join(withPositions ? ' → ' : '')
  }
}

/** Reads what was typed into a list: cases in the user's letters, separated by spaces or commas. */
export function parseCaseList(text: string, cases: readonly TrainCase[], scheme: string) {
  const byToken = new Map(cases.map((item) => [caseToken(item, scheme).toUpperCase(), item.key]))
  const tokens = text.toUpperCase().split(/[\s,;]+/).filter(Boolean)
  const keys = [...new Set(tokens.filter((token) => byToken.has(token)).map((token) => byToken.get(token)!))]
  const unknown = [...new Set(tokens.filter((token) => !byToken.has(token)))]
  return { keys, unknown }
}

