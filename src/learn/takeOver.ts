// Taking over an alg from the tips as the user's own, with a way back.
import type { Database } from '../data/db.ts'
import { isUntouched, undoChange, type Undo } from '../data/undo.ts'
import { checkAlg, overrideId, saveOverride, type CaseSet } from '../methods/cases.ts'

/** An alg that was taken over on this page, and what it replaced. */
export type Choice = { id: string; text: string; undo: Undo }

/** Saves `text`, as it is written in the tip, after the same check as a typed alg. */
export async function takeOver(database: Database, set: CaseSet, letter: string, text: string): Promise<Choice> {
  const checked = checkAlg(set, letter, text)
  if ('error' in checked) throw new Error(`Not an alg for ${set.id} ${letter}: ${text}`)
  return { id: overrideId(set, letter), text, undo: await saveOverride(database, set, letter, checked.alg) }
}

/** Undoes the last choice for a letter. Returns how to take it out of the choices, so that every "Undo" that is left still works. */
export async function takeBack(database: Database, choice: Choice): Promise<(choices: readonly Choice[]) => readonly Choice[]> {
  const [replaced] = choice.undo
  const [restored] = await undoChange(database, choice.undo)
  return (choices) =>
    choices.flatMap((other) => {
      if (other === choice) return []
      const [{ before, after }] = other.undo
      // This brought back an earlier choice for the letter, which can be undone from here.
      if (restored && other.id === choice.id && isUntouched(replaced.before, after)) return [{ ...other, undo: [{ before, after: restored }] }]
      return [other]
    })
}
