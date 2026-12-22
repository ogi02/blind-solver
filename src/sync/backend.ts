// The account service (Supabase). Loaded only when needed: see account.ts.
import { createClient, isAuthApiError, isAuthRetryableFetchError, type Session } from '@supabase/supabase-js'
import type { Remote, RemoteRecord } from './engine.ts'
import { AccountError, AUTH_KEY } from './errors.ts'

export type User = { id: string; email: string }

export type Backend = {
  /** `null` if this device is not logged in (any more). Throws if that cannot be checked now. */
  session: () => Promise<User | null>
  sendCode: (email: string) => Promise<void>
  verify: (email: string, code: string) => Promise<User>
  /** Logs out this device only; also works offline. */
  signOut: () => Promise<void>
  /** Every request fails if someone else has logged in meanwhile, so data never reaches another account. */
  remote: (userId: string) => Remote
}

const TIMEOUT_MS = 20_000

const unreachable = () => new AccountError(navigator.onLine ? 'unavailable' : 'offline')

function toAccountError(error: unknown): AccountError {
  if (isAuthRetryableFetchError(error)) return unreachable()
  if (isAuthApiError(error)) {
    if (error.status === 429) return new AccountError('too-many')
    if (error.status >= 500) return new AccountError('unavailable')
    // Sign-ups are off: `otp_disabled` for an unknown address, `signup_disabled` from the general check.
    if (error.code === 'otp_disabled' || error.code === 'signup_disabled') return new AccountError('invite-only')
    if (error.code === 'otp_expired') return new AccountError('wrong-code')
    if (error.code === 'validation_failed' || error.code === 'email_address_invalid') return new AccountError('bad-email')
  }
  return new AccountError('failed', { cause: error })
}

function throwIfFailed({ error, status }: { error: unknown; status: number }) {
  if (!error) return
  if (status === 0) throw unreachable()
  if (status === 401) throw new AccountError('expired')
  // Also what a paused project answers.
  if (status >= 500) throw new AccountError('unavailable')
  throw new AccountError('failed', { cause: error })
}

export function createBackend(url: string, key: string): Backend {
  const client = createClient(url, key, {
    auth: {
      storageKey: AUTH_KEY,
      // The link in the email only works in the browser that asked for it, so nobody can
      // send someone a link that logs them in to a foreign account.
      flowType: 'pkce',
    },
    // account.ts retries by itself, and shows the problem meanwhile.
    db: { retry: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(TIMEOUT_MS) }),
    },
  })
  const toUser = (session: Session): User => ({ id: session.user.id, email: session.user.email ?? '' })

  return {
    async session() {
      const { data, error } = await client.auth.getSession()
      if (data.session) return toUser(data.session)
      if (isAuthRetryableFetchError(error)) throw unreachable()
      return null
    },
    async sendCode(email) {
      const { error } = await client.auth.signInWithOtp({
        email,
        // Accounts are invite-only: an unknown address gets an error, not a new account.
        options: { emailRedirectTo: `${location.origin}/login`, shouldCreateUser: false },
      })
      if (error) throw toAccountError(error)
    },
    async verify(email, token) {
      const { data, error } = await client.auth.verifyOtp({ email, token, type: 'email' })
      if (error) throw toAccountError(error)
      if (!data.session) throw new AccountError('failed')
      return toUser(data.session)
    },
    async signOut() {
      await client.auth.signOut({ scope: 'local' })
    },
    remote(userId) {
      /** The token of exactly this user. By default the client uses whoever is logged in when it sends. */
      const authorization = async () => {
        const { data, error } = await client.auth.getSession()
        if (data.session?.user.id === userId) return `Bearer ${data.session.access_token}`
        throw isAuthRetryableFetchError(error) ? unreachable() : new AccountError('expired')
      }
      return {
        async push(changes) {
          throwIfFailed(await client.rpc('push_records', { changes }).setHeader('Authorization', await authorization()))
        },
        async pull(after, limit) {
          const result = await client
            .from('records')
            .select('kind, id, data, deleted, updatedAt:updated_at, rev')
            .gt('rev', after)
            .order('rev')
            .limit(limit)
            .setHeader('Authorization', await authorization())
          throwIfFailed(result)
          return (result.data ?? []) as RemoteRecord[]
        },
      }
    },
  }
}
