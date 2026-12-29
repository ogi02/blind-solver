import { useLocation } from 'react-router'

/**
 * For a page that is linked from many others: the address it was opened from, kept in the history entry. Lessons and guides
 * pass it on from chapter to chapter. `null` when the page was opened
 * directly. `backState` is what that page needs to know when it is opened again. `isInSetup`
 * is also true for a page that was opened from such a page.
 * `own` is the `backState` for the pages linked from this one, which come back with a new entry.
 */
export function useOrigin() {
  const { state } = useLocation() as { state: { from?: string; backState?: unknown; isInSetup?: boolean } | null }
  const from = state?.from ?? null
  const own = from === null ? undefined : { ...state, keepFocus: undefined }
  return { from, backState: state?.backState, own, isInSetup: state?.isInSetup ?? from?.startsWith('/setup') ?? false }
}
