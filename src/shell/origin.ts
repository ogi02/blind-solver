import { useLocation } from 'react-router'

/**
 * For a page that is linked from many others: the address it was opened from, kept in the history entry. It is always the
 * entry before this one. `null` when the page was opened directly.
 */
export function useOrigin() {
  const { state } = useLocation() as { state: { from?: string } | null }
  const from = state?.from ?? null
  return { from, isInSetup: from?.startsWith('/setup') ?? false }
}
