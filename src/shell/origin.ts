import { useLocation } from 'react-router'

/**
 * For a page that is linked from many others: the address it was opened from, kept in the history entry. It is the entry
 * before this one, except in lessons and guides, which pass it on from chapter to chapter. `null` when the page was opened
 * directly. `backState` is what that page needs to know when it is opened again. `isInSetup`
 * is also true for a page that was opened from such a page. `isBefore`: `from` is the entry before this one for sure.
 * `own` is the `backState` for the pages linked from this one, which come back with a new entry.
 */
export function useOrigin() {
  const { state } = useLocation() as { state: { from?: string; backState?: unknown; isBefore?: boolean; isInSetup?: boolean } | null }
  const from = state?.from ?? null
  const own = from === null ? undefined : { ...state, isBefore: undefined, keepFocus: undefined }
  return { from, backState: state?.backState, isBefore: state?.isBefore === true, own, isInSetup: state?.isInSetup ?? from?.startsWith('/setup') ?? false }
}
