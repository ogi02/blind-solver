/** Where the browser keeps the login. */
export const AUTH_KEY = 'blind-learner:auth'

export type AccountErrorCode =
  | 'offline'
  /** The device is online, but the account service does not answer. */
  | 'unavailable'
  | 'expired'
  | 'wrong-code'
  | 'bad-email'
  | 'too-many'
  /** No account for this address, and new ones cannot be made. */
  | 'invite-only'
  | 'failed'

export class AccountError extends Error {
  readonly code: AccountErrorCode

  constructor(code: AccountErrorCode, options?: ErrorOptions) {
    super(code, options)
    this.name = 'AccountError'
    this.code = code
  }
}

export const errorCode = (error: unknown): AccountErrorCode => (error instanceof AccountError ? error.code : 'failed')
