// Remembers that a code was asked for: opening the mail app can make the phone close this one.
const PENDING_KEY = 'blind-learner:login'
/** Codes work for an hour. */
const CODE_MS = 3_600_000

type Pending = {
  email: string
  sentAt: number
  /** "Continue" to removing the data of another account from this device: see otherData.ts. */
  answer?: string
}

export function readPending(): Pending | null {
  try {
    const { email, sentAt, answer } = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as Pending
    if (typeof email === 'string' && Date.now() - sentAt < CODE_MS) return { email, sentAt, answer }
    localStorage.removeItem(PENDING_KEY)
    return null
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
