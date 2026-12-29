// The addresses of the trainer. A set opens its drill at once, unless there is something to choose first.
import type { CaseSet } from '../methods/cases.ts'
import { hasTargetChoice, type Choice } from './deck.ts'

export const setPath = (set: CaseSet) => `/train/${set.id}`

const query = (set: CaseSet, { first, second, target }: Choice) => {
  const text = new URLSearchParams({
    ...(set.byPair && first && { first }),
    ...(set.byPair && second && { second }),
    ...(hasTargetChoice(set) && target !== 'both' && { target }),
  }).toString()
  return text && `?${text}`
}
export const choicePath = (set: CaseSet, choice: Choice) => setPath(set) + query(set, choice)
export const drillPath = (set: CaseSet, choice: Choice) =>
  set.byPair || hasTargetChoice(set) ? `${setPath(set)}/session${query(set, choice)}` : setPath(set)

/** Only what can be chosen for this set. Anything else in the address chooses nothing. */
export function readChoice(set: CaseSet, params: URLSearchParams): Choice {
  const letter = (name: string) => (set.byPair && /^[A-X]$/.test(params.get(name) ?? '') ? params.get(name)! : '')
  const target = hasTargetChoice(set) ? params.get('target') : null
  return { first: letter('first'), second: letter('second'), target: target === 'first' || target === 'second' ? target : 'both' }
}
