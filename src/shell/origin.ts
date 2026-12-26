import { useLocation } from 'react-router'

/**
 * For a page that is linked from many others: the address it was opened from, kept in the history entry. It is the entry
 * before this one, except in lessons and guides, which pass it on from chapter to chapter. `null` when the page was opened
 * directly. `backState` is what that page needs to know when it is opened again.
 */
export function useOrigin() {
  const { state } = useLocation() as { state: { from?: string; backState?: unknown } | null }
  const from = state?.from ?? null
  return { from, backState: state?.backState, isInSetup: from?.startsWith('/setup') ?? false }
}
