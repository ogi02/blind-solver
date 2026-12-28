// Remembers that a code was asked for: opening the mail app can make the phone close this one.
const PENDING_KEY = 'blind-learner:login'
/** Codes work for an hour. */
const CODE_MS = 3_600_000

type Pending = { email: string; sentAt: number }

export function readPending(): Pending | null {
  try {
    const { email, sentAt } = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as Pending
    return typeof email === 'string' && Date.now() - sentAt < CODE_MS ? { email, sentAt } : null
  } catch {
    return null
  }
}

export function writePending(pending: Pending | null) {
  try {
    if (pending) localStorage.setItem(PENDING_KEY, JSON.stringify(pending))
    else localStorage.removeItem(PENDING_KEY)
  } catch {
    // Storage blocked: only a reload loses the address.
  }
}
