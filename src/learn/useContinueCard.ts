import { continueCard, passedId, type Card, type Step } from './path.ts'
import { useFinishedChapters, useOldChapters } from './progress.ts'

/** The card on Home: `null` if there is none, `undefined` until that is known. `passed` was left just now, and may not be stored yet. */
export function useContinueCard(passed?: Step): Card | null | undefined {
  const finished = useFinishedChapters()
  const old = useOldChapters()
  if (!finished || !old) return undefined
  return continueCard(passed ? new Set([...finished, passedId(passed)]) : finished, old)
}
