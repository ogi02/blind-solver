import { useLocation } from 'react-router'
import type { Event3x3 } from '../scramble/events.ts'

export const SCRAMBLER = '/scramble'

/** What "When a solve fails" knows about where it was opened, besides the way back. */
type FailsState = {
  /** The one that the reader was practising. */
  event?: Event3x3
  /** The address of the practice, also when the page was opened from its scrambler. */
  practice?: string
}
export const useFailsState = () => (useLocation().state ?? {}) as FailsState
