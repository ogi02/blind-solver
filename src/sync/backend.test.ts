import { afterEach, expect, test, vi } from 'vitest'
import { createBackend } from './backend'
import { AccountError } from './errors'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

/** Answers every request like Supabase Auth does when sign-ups are off. */
function refuse(status: number, body: object, headers: Record<string, string> = {}) {
  const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } }),
  )
  vi.stubGlobal('fetch', fetch)
  return fetch
}

const send = () => createBackend('http://localhost:54321', 'anon').sendCode('stranger@example.com')

test.each([
  // An unknown address while new users may not be created.
  ['otp_disabled', 'Signups not allowed for otp'],
  // Sign-ups turned off for the whole project.
  ['signup_disabled', 'Signups not allowed for this instance'],
])('%s means accounts are invite-only', async (code, msg) => {
  refuse(422, { code: 422, error_code: code, msg })
  await expect(send()).rejects.toEqual(new AccountError('invite-only'))
  // Newer versions of the service name the code in `code`.
  refuse(422, { code, message: msg }, { 'x-supabase-api-version': '2024-01-01' })
  await expect(send()).rejects.toMatchObject({ code: 'invite-only' })
})

test('never creates an account', async () => {
  const fetch = refuse(200, {})
  await send()
  const [url, init] = fetch.mock.calls[0]
  expect(String(url)).toContain('/auth/v1/otp')
  expect(JSON.parse(String(init?.body))).toMatchObject({ email: 'stranger@example.com', create_user: false })
})

test('other refusals keep their meaning', async () => {
  refuse(422, { code: 422, error_code: 'validation_failed', msg: 'Unable to validate email address' })
  await expect(send()).rejects.toMatchObject({ code: 'bad-email' })
  refuse(429, { code: 429, error_code: 'over_email_send_rate_limit', msg: 'Too many' })
  await expect(send()).rejects.toMatchObject({ code: 'too-many' })
})
