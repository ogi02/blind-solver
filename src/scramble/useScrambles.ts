import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStorageFailed } from '../data/live.ts'
import type { ScrambleEvent } from './events.ts'
import { scrambleDb, useScrambleSets, type ScrambleSet } from './history.ts'
import { nextScramble, prepareScramble } from './scrambler.ts'

/** What is being made. */
type Draft = {
  /** The set that gets more or fewer cubes, or `null` for a new set. */
  changes: ScrambleSet | null
  /** Those that are ready. There can be more than `total`: the cubes that were removed. */
  scrambles: string[]
  total: number
}

/** The current set of an event. Without one, it makes `count` scrambles right away. */
export function useScrambles(event: ScrambleEvent, count: number) {
  const sets = useScrambleSets()
  const isLoaded = useStorageFailed() || sets !== null
  const lastSets = useRef(sets)
  useLayoutEffect(() => {
    lastSets.current = sets
  }, [sets])
  /** `before`: the stored sets when it was made. They can lag behind for a moment. */
  const [made, setMade] = useState<{ set: ScrambleSet; before: ScrambleSet[] | null } | null>(null)
  // Another tab can have changed the number of cubes since.
  const stored = made && made.before !== sets ? sets?.find(({ id }) => id === made.set.id) : null
  const current = stored ?? made?.set ?? sets?.find((set) => set.event === event) ?? null
  /** What is ready while making a set, and how many there will be. */
  const [progress, setProgress] = useState<{ scrambles: string[]; total: number } | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  /** Stays after a failure, for the next try. */
  const draft = useRef<Draft>(null)
  const running = useRef<AbortController>(null)
  const isSaving = useRef(false)
  const source = event === 'mbld' ? '3bld' : event

  /** Makes what is missing, then saves and shows the set. `draft` can get another total in the meantime. */
  const run = useCallback(
    async (wanted: Draft, lastNumber: number) => {
      running.current?.abort()
      const control = new AbortController()
      running.current = control
      draft.current = wanted
      setHasFailed(false)
      const { scrambles, changes } = wanted
      try {
        while (scrambles.length < draft.current.total) {
          setProgress({ scrambles: [...scrambles], total: draft.current.total })
          const scramble = await nextScramble(source)
          if (control.signal.aborted) return
          scrambles.push(scramble)
        }
      } catch {
        if (control.signal.aborted) return
        running.current = null
        setProgress(null)
        setHasFailed(true)
        return
      }
      const { total } = draft.current
      running.current = null
      draft.current = null
      const { id, number } = changes ?? { id: Date.now(), number: lastNumber + 1 }
      const removed = scrambles.slice(total)
      const set: ScrambleSet = { id, event, number, scrambles: scrambles.slice(0, total), ...(removed.length > 0 && { removed }) }
      // Saved before it is shown, so that a scramble someone has seen is still there after a reload.
      // Storage blocked or full: the set is still shown until the app closes.
      isSaving.current = true
      await scrambleDb.save(set).catch(() => {})
      isSaving.current = false
      setMade({ set, before: lastSets.current })
      setProgress(null)
    },
    [event, source],
  )

  const lastNumber = current?.number ?? 0
  const makeNew = (total: number) => {
    // Lasts only a moment. The next set has to come after the one being saved.
    if (isSaving.current) return
    void run({ changes: null, scrambles: [], total }, lastNumber)
  }

  /** Goes on with what is being made, or else changes the current set. */
  const changeCount = (total: number) => {
    if (isSaving.current) return
    const { changes, scrambles } = draft.current ?? { changes: current, scrambles: [...(current?.scrambles ?? []), ...(current?.removed ?? [])] }
    if (!running.current || scrambles.length >= total) return void run({ changes, scrambles, total }, lastNumber)
    draft.current = { changes, scrambles, total }
    setProgress({ scrambles: [...scrambles], total })
  }

  const cancel = () => {
    running.current?.abort()
    running.current = null
    draft.current = null
    setProgress(null)
  }

  const firstCount = useRef(count)
  const isMissing = isLoaded && !current
  useEffect(() => {
    if (isMissing) void run({ changes: null, scrambles: [], total: firstCount.current }, 0)
  }, [isMissing, run])
  // Only on leaving: a set from another tab can arrive while this one still makes its own.
  useEffect(() => () => running.current?.abort(), [])

  // Has the next one ready. Whether that worked matters only once it is needed.
  const isIdle = current !== null && !progress
  useEffect(() => {
    if (isIdle) prepareScramble(source).catch(() => {})
  }, [isIdle, source])

  return { current, progress, hasFailed, cancel, makeNew, changeCount, retry: () => draft.current && void run(draft.current, lastNumber) }
}
