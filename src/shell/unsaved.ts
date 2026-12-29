// Progress that could not be saved (#156). The page says so that is open when that is known, which after "Next" is the one
// that it opened: until saving works or that page is left.
import { useSyncExternalStore } from 'react'

/** The page that says so. */
let failedOn: { entry: string; path: string } | null = null
const listeners = new Set<() => void>()
function set(next: typeof failedOn) {
  if (failedOn === next) return
  failedOn = next
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useIsUnsaved = () => useSyncExternalStore(subscribe, () => failedOn !== null)

/** Follows the saving of something that the user did. */
export function watchSaving(work: Promise<unknown>) {
  // Said again if it fails again.
  set(null)
  work.then(
    () => set(null),
    // A link has opened its page by then.
    () => setTimeout(() => set({ entry: (history.state as { key?: string } | null)?.key ?? '', path: location.pathname })),
  )
}

/** For every entry of the history that is shown. `isReplaced`: it took the place of the one before, such as another view of the same page. */
export function showsEntry(entry: string, path: string, isReplaced: boolean) {
  if (!failedOn || failedOn.entry === entry) return
  if (isReplaced && failedOn.path === path) failedOn = { entry, path }
  else set(null)
}
