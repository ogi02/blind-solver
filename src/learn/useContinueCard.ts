import { continueCard, type Card } from './path.ts'
import { useFinishedChapters, useOldChapters } from './progress.ts'

/** The card on Home: `null` if there is none, `undefined` until that is known. */
export function useContinueCard(): Card | null | undefined {
  const finished = useFinishedChapters()
  const old = useOldChapters()
  return finished && old ? continueCard(finished, old) : undefined
}
