// The addresses of the trainer. A set of letters opens its drill at once, a set of pairs first asks for letters.
import type { CaseSet } from '../methods/cases.ts'
import type { LetterChoice } from './deck.ts'

export const setPath = (set: CaseSet) => `/train/${set.id}`

const query = ({ first, second }: LetterChoice) => {
  const text = new URLSearchParams({ ...(first && { first }), ...(second && { second }) }).toString()
  return text && `?${text}`
}
export const choicePath = (set: CaseSet, choice: LetterChoice) => setPath(set) + (set.byPair ? query(choice) : '')
export const drillPath = (set: CaseSet, choice: LetterChoice) => (set.byPair ? `${setPath(set)}/session${query(choice)}` : setPath(set))

export function readChoice(params: URLSearchParams): LetterChoice {
  const letter = (name: string) => (/^[A-X]$/.test(params.get(name) ?? '') ? params.get(name)! : '')
  return { first: letter('first'), second: letter('second') }
}
