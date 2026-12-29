// What was typed for a pair, for the editor on the page Pairs and the one over the flashcards.
import { useRef, useState, type KeyboardEvent } from 'react'
import { db } from '../data/db.ts'
import { useReviews } from '../review/logs.ts'
import { countStartingOver } from '../review/pairCards.ts'
import { useUserSettings } from '../settings/store.ts'
import { alsoUsedBy, cleanWord, savePairs, type Pairs } from './pairs.ts'

type Draft = { word?: string; note?: string }

/** The word and note as they are typed, and saving them. */
export function usePairDraft(pair: string, pairs: Pairs) {
  const [settings] = useUserSettings()
  const reviews = useReviews()
  // Only what was typed here; the rest follows the database, which a sync can change.
  const [draft, setDraft] = useState<Draft>({})
  const [message, setMessage] = useState<'saved' | 'no-word' | 'failed' | null>(null)
  const [isBusy, setBusy] = useState(false)
  const isRunning = useRef(false)
  const input = useRef<HTMLInputElement>(null)

  const stored = pairs.get(pair)
  const word = draft.word ?? stored?.word ?? ''
  const note = draft.note ?? stored?.note ?? ''
  const isChanged = cleanWord(word) !== (stored?.word ?? '') || note.trim() !== (stored?.note ?? '')

  const setRunning = (value: boolean) => {
    isRunning.current = value
    setBusy(value)
  }
  /** Tries to change the database. Afterwards nothing else is saved until `goOn`, unless it failed. */
  const run = async (change: () => Promise<unknown>): Promise<boolean> => {
    if (isRunning.current) return false
    setRunning(true)
    try {
      await change()
      return true
    } catch {
      setRunning(false)
      setMessage('failed')
      return false
    }
  }
  return {
    pair,
    stored,
    word,
    note,
    input,
    message,
    isChanged,
    isBusy,
    isBlank: !cleanWord(word) && !note.trim(),
    alsoUsedBy: alsoUsedBy(settings.letters, pairs, pair, word),
    startsOver: cleanWord(word) !== '' && countStartingOver(pairs, [{ pair, word }], settings, reviews ?? []) > 0,
    edit(changes: Draft) {
      setDraft((current) => ({ ...current, ...changes }))
      setMessage(null)
    },
    /** Back to what is saved. */
    reset(next: 'saved' | null = null) {
      setDraft({})
      setMessage(next)
    },
    run,
    goOn: () => setRunning(false),
    /** Whether it is saved now. */
    async save(): Promise<boolean> {
      if (!cleanWord(word)) {
        setMessage('no-word')
        input.current?.focus()
        return false
      }
      return run(async () => isChanged && savePairs(db, [{ pair, word, note }]))
    },
  }
}

export type PairDraft = ReturnType<typeof usePairDraft>

/** For the form: a key that is held down saves or skips once. In the note, Enter is a new line. */
export const ignoreHeldEnter = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && event.repeat && !(event.target instanceof HTMLTextAreaElement)) event.preventDefault()
}
