// Progress that could not be saved (#156). One text at a time, until saving works or the page is left. After "Next" it is
// on the page that this opened.
import { useSyncExternalStore } from 'react'
import { useStorageFailed } from '../data/live.ts'

type Entry = { key: string; path: string }
type Save = {
  number: number
  /** Where the text is: at the top of the page, or at a name that something on the page looks for. */
  place: string
  /** The page that the text belongs to. */
  on: Entry
  /** The next page takes its place. */
  opensPage: boolean
  isLeft: boolean
}

const TOP = 'top'
let current: Entry = { key: '', path: '' }
let count = 0
/** The number of the latest save whose end is known. What an earlier one says after that is old. */
let known = 0
const running = new Set<Save>()
let failed: Save | null = null
const listeners = new Set<() => void>()
function setFailed(next: Save | null) {
  if (failed === next) return
  failed = next
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Whether the text is at this place now. If the storage cannot be read, its notice says enough. */
export function useIsUnsaved(place = TOP) {
  const isHere = useSyncExternalStore(subscribe, () => failed?.place === place)
  return !useStorageFailed() && isHere
}

/** Follows the saving of something that the user did. `opensPage`: with a link, which leads to another page meanwhile. */
export function watchSaving(work: Promise<unknown>, { place = TOP, opensPage = false } = {}) {
  const save: Save = { number: ++count, place, on: current, opensPage, isLeft: false }
  running.add(save)
  // Said again if it fails again.
  setFailed(null)
  const end = (hasFailed: boolean) => {
    running.delete(save)
    if (save.number < known) return
    known = save.number
    setFailed(hasFailed && !save.isLeft ? save : null)
  }
  work.then(
    () => end(false),
    () => end(true),
  )
}

/** For every entry of the history that is shown. `isReplaced`: it took the place of the one before, such as another view of the same page. */
export function showsEntry(key: string, path: string, isReplaced: boolean) {
  current = { key, path }
  for (const save of failed ? [...running, failed] : running) {
    if (save.on.key === key) continue
    const isSamePage = isReplaced && save.on.path === path
    if (!isSamePage && !save.opensPage) save.isLeft = true
    else {
      save.on = current
      if (!isSamePage) save.opensPage = false
    }
  }
  if (failed?.isLeft) setFailed(null)
}
