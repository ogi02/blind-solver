import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { db } from '../data/db.ts'
import { deviceStore } from '../settings/store.ts'
import { account, useAccount } from '../sync/account.ts'
import { errorCode, type AccountErrorCode } from '../sync/errors.ts'

const PENDING_KEY = 'blind-learner:login'
const RESEND_MS = 60_000
/** Codes work for an hour. */
const CODE_MS = 3_600_000

type Pending = { email: string; sentAt: number }

/** Opening the mail app can make the phone close this one, so the entered address is kept. */
function readPending(): Pending | null {
  try {
    const { email, sentAt } = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as Pending
    return typeof email === 'string' && Date.now() - sentAt < CODE_MS ? { email, sentAt } : null
  } catch {
    return null
  }
}

function writePending(pending: Pending | null) {
  try {
    if (pending) localStorage.setItem(PENDING_KEY, JSON.stringify(pending))
    else localStorage.removeItem(PENDING_KEY)
  } catch {
    // Storage blocked: only a reload loses the address.
  }
}

/** What the link in the email added to the address. */
function readLink() {
  const parameters = new URLSearchParams(`${location.search.slice(1)}&${location.hash.slice(1)}`)
  if (parameters.has('error')) return 'broken'
  return parameters.has('code') ? 'open' : null
}

/** Seconds until `time`, counting down. */
function useSecondsUntil(time: number) {
  const [now, setNow] = useState(Date.now)
  // `now` is up to one tick old, so without the limit it could start too high.
  const seconds = Math.min(RESEND_MS / 1000, Math.max(0, Math.ceil((time - now) / 1000)))
  const isRunning = seconds > 0
  useEffect(() => {
    if (!isRunning) return
    const interval = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(interval)
  }, [isRunning, time])
  return seconds
}

const input = 'w-full rounded-button border bg-surface px-4'
const textButton = 'min-h-11 min-w-11 text-sm text-muted disabled:cursor-default'

export function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { setupDone } = deviceStore.get()
  const [pending, setPending] = useState(readPending)
  const [email, setEmail] = useState(pending?.email ?? '')
  /** Emails have only a link until an own email service is set up, so the code is asked for on request. */
  const [hasCode, setHasCode] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState<AccountErrorCode | 'link' | null>(null)
  const [link] = useState(readLink)
  const [isCheckingLink, setCheckingLink] = useState(link !== null)
  const [isBusy, setBusy] = useState(link !== null)
  const resendIn = useSecondsUntil((pending?.sentAt ?? 0) + RESEND_MS)

  const work = async (task: () => Promise<void>) => {
    if (isBusy) return
    setBusy(true)
    setError(null)
    try {
      await task()
    } catch (failure) {
      setError(errorCode(failure))
    } finally {
      setBusy(false)
    }
  }

  const { email: loggedInAs, status, lastSync } = useAccount()
  /** Logged in, but this device has never had the account's data. Also after a reload. */
  const needsFirstSync = loggedInAs !== null && lastSync === null && status !== 'expired'

  const goOn = async () => {
    writePending(null)
    const hasSettings = (await db.list('setting')).length > 0
    if (hasSettings) deviceStore.set((s) => ({ ...s, setupDone: true }))
    void navigate(setupDone || hasSettings ? '/' : '/setup', { replace: true })
  }

  const send = () =>
    work(async () => {
      const address = email.trim()
      await account.sendCode(address)
      const sent = { email: address, sentAt: Date.now() }
      writePending(sent)
      setPending(sent)
      setCode('')
      // What an earlier link left in the address says nothing about the new email.
      if (location.search || location.hash) void navigate('/login', { replace: true })
    })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (needsFirstSync) {
      void work(() => account.run())
    } else if (!pending) {
      void send()
    } else {
      void work(async () => {
        await account.verify(pending.email, code)
        if (setupDone) await goOn()
      })
    }
  }

  // Opened from the link in the email.
  const checkedLink = useRef(false)
  useEffect(() => {
    if (!link || checkedLink.current) return
    checkedLink.current = true
    const finish = async () => {
      if (link === 'broken' || !(await account.finishLink())) return setError('link')
      if (setupDone) await goOn()
    }
    void finish()
      .catch((failure: unknown) => setError(errorCode(failure)))
      .finally(() => {
        setCheckingLink(false)
        setBusy(false)
      })
  })

  // Also when the link was opened in another tab. A new device waits here for the account's settings.
  const isDone = loggedInAs !== null && lastSync !== null && status !== 'syncing' && status !== 'expired'
  const wentOn = useRef(false)
  useEffect(() => {
    if (!isDone || wentOn.current) return
    wentOn.current = true
    void goOn()
  })

  const skip = async () => {
    // The setup would send them back here. There is nothing of theirs on this device yet.
    // Telling the service can take long, so it goes on in the background.
    if (needsFirstSync && !setupDone) await Promise.race([account.logOut(false), new Promise((r) => setTimeout(r, 500))])
    void navigate(setupDone ? '/' : '/setup')
  }

  // The button that was pressed is gone or disabled now, so the focus goes to what comes next.
  const sentHeading = useRef<HTMLHeadingElement>(null)
  const codeInput = useRef<HTMLInputElement>(null)
  const emailInput = useRef<HTMLInputElement>(null)
  const wasPending = useRef(pending !== null)
  useEffect(() => {
    if (pending) (hasCode ? codeInput : sentHeading).current?.focus()
    else if (wasPending.current) emailInput.current?.focus()
    wasPending.current = pending !== null
  }, [pending, hasCode])

  const isWaiting = isBusy || (needsFirstSync && status === 'syncing') || isDone
  /** Nothing to fill in: the login itself worked, or is being checked. */
  const isLoggingIn = isCheckingLink || needsFirstSync || isDone
  const message = needsFirstSync ? (isWaiting ? null : 'first-sync') : error
  const errorId = message ? 'login-error' : undefined
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[calc(48px+env(safe-area-inset-top))] pb-[calc(24px+env(safe-area-inset-bottom))]">
      <title>{`${t('login.title')} · Blind Learner`}</title>
      <div className="flex flex-col items-center text-center">
        <span
          aria-hidden="true"
          className="flex size-16 items-center justify-center rounded-[18px] bg-accent font-mono text-[26px] font-bold text-on-accent"
        >
          BL
        </span>
        <h1 tabIndex={-1} className="mt-5 text-[28px] leading-9 font-bold outline-none">
          Blind Learner
        </h1>
        <p className="mt-3 max-w-[300px] text-muted">{t('login.tagline')}</p>
      </div>

      <form onSubmit={submit} className="mt-10 flex flex-col gap-2.5">
        {isLoggingIn ? null : pending ? (
          <>
            <h2 ref={sentHeading} tabIndex={-1} className="text-lg leading-6 font-semibold wrap-anywhere outline-none">
              {t('login.sent', { email: pending.email })}
            </h2>
            <p>{t('login.openLink')}</p>
            <p className="text-sm text-muted">{t('login.linkElsewhere')}</p>
            {hasCode && (
              <>
                <label htmlFor="code" className="mt-4 text-sm font-medium wrap-anywhere">
                  {t('login.codeLabel', { email: pending.email })}
                </label>
                <input
                  ref={codeInput}
                  id="code"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  aria-invalid={error === 'wrong-code'}
                  aria-describedby={errorId}
                  className={`${input} h-16 border-accent-strong text-center font-mono text-[28px] tracking-[0.4em]`}
                />
              </>
            )}
          </>
        ) : (
          <>
            <label htmlFor="email" className="text-sm font-medium">
              {t('login.email')}
            </label>
            <input
              ref={emailInput}
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={error === 'bad-email'}
              aria-describedby={errorId}
              className={`${input} h-13 border-border text-base`}
            />
          </>
        )}
        <p role="alert" id="login-error" className="text-sm text-danger empty:hidden">
          {message && t(`login.errors.${message}`)}
        </p>
        {pending && !hasCode && !isLoggingIn ? (
          // The keys keep React from turning this button into the submit button during its own click.
          <button key="code" type="button" className={`${secondaryButton} mt-2`} onClick={() => setHasCode(true)}>
            {t('login.haveCode')}
          </button>
        ) : (
          <button
            key="submit"
            type="submit"
            aria-disabled={isWaiting}
            className={`${primaryButton} mt-2 aria-disabled:opacity-60`}
          >
            {t(isWaiting ? 'login.wait' : needsFirstSync ? 'login.retry' : pending ? 'login.verify' : 'login.send')}
          </button>
        )}
        {isLoggingIn ? null : pending ? (
          <div className="flex justify-between gap-4">
            <button
              type="button"
              className={textButton}
              onClick={() => {
                writePending(null)
                setPending(null)
                setHasCode(false)
                setError(null)
              }}
            >
              {t('login.changeEmail')}
            </button>
            <button type="button" className={textButton} disabled={resendIn > 0} onClick={() => void send()}>
              {resendIn > 0
                ? t('login.resendIn', { seconds: resendIn })
                : t(isWaiting && !hasCode ? 'login.wait' : 'login.resend')}
            </button>
          </div>
        ) : (
          <p className="text-[13px] leading-[19px] text-muted">{t('login.sendHint')}</p>
        )}
      </form>

      <div className="flex-1" />
      <button type="button" className={`${secondaryButton} mt-8`} onClick={() => void skip()}>
        {t('login.skip')}
      </button>
      <p className="mt-3 text-center text-xs leading-[18px] text-muted">{t('login.skipHint')}</p>
    </main>
  )
}
