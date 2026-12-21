import { useCallback, useEffect, useRef, useState } from 'react'
import { useStorageFailed } from '../data/live.ts'
import type { ScrambleEvent } from './events.ts'
import { scrambleDb, useScrambleSets, type ScrambleSet } from './history.ts'
import { nextScramble, prepareScramble } from './scrambler.ts'

/** The current set of an event. Without one, it makes `count` scrambles right away. */
export function useScrambles(event: ScrambleEvent, count: number) {
  const sets = useScrambleSets()
  const isLoaded = useStorageFailed() || sets !== null
  const [made, setMade] = useState<ScrambleSet | null>(null)
  const current = made ?? sets?.find((set) => set.event === event) ?? null
  /** What is ready while making a set, and how many there will be. */
  const [progress, setProgress] = useState<{ scrambles: string[]; total: number } | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  const running = useRef<AbortController>(null)
  const isSaving = useRef(false)
  const source = event === 'mbld' ? '3bld' : event

  /** Makes a new set after `previous`, or changes how many scrambles `previous` has. */
  const make = useCallback(
    async (total: number, previous: ScrambleSet | null, isChange = false) => {
      // Lasts only a moment. The next set has to come after the one being saved.
      if (isSaving.current) return
      running.current?.abort()
      const run = new AbortController()
      running.current = run
      setHasFailed(false)
      const scrambles = isChange && previous ? previous.scrambles.slice(0, total) : []
      try {
        while (scrambles.length < total) {
          setProgress({ scrambles: [...scrambles], total })
          const scramble = await nextScramble(source)
          if (run.signal.aborted) return
          scrambles.push(scramble)
        }
      } catch {
        if (run.signal.aborted) return
        setProgress(null)
        setHasFailed(true)
        return
      }
      const set =
        isChange && previous
          ? { ...previous, scrambles }
          : { id: Date.now(), event, number: (previous?.number ?? 0) + 1, scrambles }
      // Saved before it is shown, so that a scramble someone has seen is still there after a reload.
      // Storage blocked or full: the set is still shown until the app closes.
      isSaving.current = true
      await scrambleDb.save(set).catch(() => {})
      isSaving.current = false
      setMade(set)
      setProgress(null)
    },
    [event, source],
  )

  const cancel = () => {
    running.current?.abort()
    setProgress(null)
  }

  const firstCount = useRef(count)
  const isMissing = isLoaded && !current
  useEffect(() => {
    if (isMissing) void make(firstCount.current, null)
  }, [isMissing, make])
  // Only on leaving: a set from another tab can arrive while this one still makes its own.
  useEffect(() => () => running.current?.abort(), [])

  // Has the next one ready. Whether that worked matters only once it is needed.
  const isIdle = current !== null && !progress
  useEffect(() => {
    if (isIdle) prepareScramble(source).catch(() => {})
  }, [isIdle, source])

  return {
    current,
    progress,
    hasFailed,
    cancel,
    makeNew: (total: number) => void make(total, current),
    changeCount: (total: number) => void make(total, current, true),
  }
}
