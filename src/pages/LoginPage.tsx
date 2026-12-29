import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Icon } from '../components/Icon.tsx'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { db } from '../data/db.ts'
import { isStandalone } from '../pwa/standalone.ts'
import { Illustration } from '../shell/Logo.tsx'
import { useOrigin } from '../shell/origin.ts'
import { BackLink } from '../shell/Page.tsx'
import { deviceStore } from '../settings/store.ts'
import { account, useAccount } from '../sync/account.ts'
import { errorCode, type AccountErrorCode } from '../sync/errors.ts'
import { UnansweredError } from '../sync/otherData.ts'
import { readPending, writePending } from '../sync/pendingLogin.ts'
import { OtherDataDialog } from './OtherDataDialog.tsx'

const RESEND_MS = 60_000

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
  const { from } = useOrigin()
  const [pending, setPending] = useState(readPending)
  const [email, setEmail] = useState(pending?.email ?? '')
  /** The link would open the browser, which does not share the login with the home-screen app. */
  const [isApp] = useState(isStandalone)
  const [code, setCode] = useState('')
  const [error, setError] = useState<AccountErrorCode | 'link' | null>(null)
  const [link] = useState(readLink)
  const [isCheckingLink, setCheckingLink] = useState(link !== null)
  const [isBusy, setBusy] = useState(link !== null)
  /** The address whose login would remove the data of another account. */
  const [asking, setAsking] = useState<string | null>(null)
  /** The last "Continue". The login checks whether it still fits the data. */
  const answer = useRef(pending?.answer)
  const resendIn = useSecondsUntil((pending?.sentAt ?? 0) + RESEND_MS)

  const fail = (failure: unknown) => {
    if (!(failure instanceof UnansweredError)) return setError(errorCode(failure))
    // The code or link is used up.
    writePending(null)
    setPending(null)
    setEmail(failure.email)
    setAsking(failure.email)
  }

  const work = async (task: () => Promise<void>) => {
    if (isBusy) return
    setBusy(true)
    setError(null)
    try {
      await task()
    } catch (failure) {
      fail(failure)
    } finally {
      setBusy(false)
    }
  }

  const { email: loggedInAs, status, lastSync } = useAccount()
  /** Logged in, but this device has never had the account's data. Also after a reload. */
  const needsFirstSync = loggedInAs !== null && lastSync === null && status !== 'expired'

  const goOn = async () => {
    // Those of an unfinished setup do not count: it still has to be finished.
    const hasSettings = (await db.getMeta('firstStart')) !== 'own' && (await db.list('setting')).length > 0
    if (hasSettings) deviceStore.set((s) => ({ ...s, setupDone: true }))
    void navigate(setupDone || hasSettings ? '/' : '/setup', { replace: true })
  }

  const send = () =>
    work(async () => {
      const address = email.trim()
      const other = await account.findOtherData(address)
      if (other && other.answer !== answer.current) return setAsking(address)
      await account.sendCode(address)
      const sent = { email: address, sentAt: Date.now(), answer: answer.current }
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
        await account.verify(pending.email, code, !setupDone, pending.answer)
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
      if (link === 'broken' || !(await account.finishLink(!setupDone, pending?.answer))) return setError('link')
      if (setupDone) await goOn()
    }
    void finish()
      .catch(fail)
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

  const isSkipping = useRef(false)
  const skip = async () => {
    if (isSkipping.current) return
    isSkipping.current = true
    // The setup would send them back here, also if the login has expired meanwhile.
    if (loggedInAs !== null && lastSync === null && !setupDone) await account.skipFirstSync().catch(() => {})
    isSkipping.current = false
    void navigate(setupDone ? '/' : '/setup')
  }

  // The button that was pressed is gone or disabled now, so the focus goes to what comes next.
  const codeInput = useRef<HTMLInputElement>(null)
  const emailInput = useRef<HTMLInputElement>(null)
  const wasPending = useRef(pending !== null)
  useEffect(() => {
    if (pending) codeInput.current?.focus()
    else if (wasPending.current) emailInput.current?.focus()
    wasPending.current = pending !== null
  }, [pending])

  const isWaiting = isBusy || (needsFirstSync && status === 'syncing') || isDone
  /** Nothing to fill in: the login itself worked, or is being checked. */
  const isLoggingIn = isCheckingLink || needsFirstSync || isDone
  const message = needsFirstSync ? (isWaiting ? null : 'first-sync') : error
  const errorId = message ? 'login-error' : undefined
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[calc(48px+env(safe-area-inset-top))] pb-[calc(24px+env(safe-area-inset-bottom))]">
      <title>{`${t('login.title')} · Blind Learner`}</title>
      {!setupDone && (
        <BackLink
          to="/welcome"
          inHistory={from === '/welcome'}
          replace
          className="absolute top-[calc(12px+env(safe-area-inset-top))] left-3 flex min-h-11 items-center gap-1 rounded-chip pr-3 pl-2 text-sm text-muted"
        >
          <Icon name="back" />
          {t('common.back')}
        </BackLink>
      )}
      <div className="flex flex-col items-center text-center">
        <Illustration size={96} />
        <h1 tabIndex={-1} className="mt-5 text-[28px] leading-9 font-bold outline-none">
          Blind Learner
        </h1>
        <p className="mt-3 max-w-[300px] text-muted">{t('login.tagline')}</p>
      </div>

      <form onSubmit={submit} className="mt-10 flex flex-col gap-2.5">
        {isLoggingIn ? null : pending ? (
          <>
            <h2 className="text-lg leading-6 font-semibold">{t('login.sent')}</h2>
            <label htmlFor="code" className="mt-2 text-sm font-medium wrap-anywhere">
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
          {message && t(`login.errors.${message}`, { skip: t('login.skip') })}
        </p>
        <button type="submit" aria-disabled={isWaiting} className={`${primaryButton} mt-2 aria-disabled:opacity-60`}>
          {t(isWaiting ? 'login.wait' : needsFirstSync ? 'login.retry' : pending ? 'login.verify' : 'login.send')}
        </button>
        {isLoggingIn ? null : pending ? (
          <>
            <p className="text-[13px] leading-[19px] text-muted">{t(isApp ? 'login.appLink' : 'login.openLink')}</p>
            <div className="flex justify-between gap-4">
              <button
                type="button"
                className={textButton}
                onClick={() => {
                  answer.current = undefined
                  writePending(null)
                  setPending(null)
                  setError(null)
                }}
              >
                {t('login.changeEmail')}
              </button>
              <button type="button" className={textButton} disabled={resendIn > 0} onClick={() => void send()}>
                {resendIn > 0 ? t('login.resendIn', { seconds: resendIn }) : t('login.resend')}
              </button>
            </div>
          </>
        ) : (
          <p className="text-[13px] leading-[19px] text-muted">{t('login.sendHint')}</p>
        )}
      </form>

      <div className="flex-1" />
      <button type="button" className={`${secondaryButton} mt-8`} onClick={() => void skip()}>
        {t('login.skip')}
      </button>
      <p className="mt-3 text-center text-xs leading-[18px] text-muted">{t('login.skipHint')}</p>
      {asking !== null && (
        <OtherDataDialog
          email={asking}
          onCancel={() => setAsking(null)}
          onContinue={(given) => {
            answer.current = given
            setAsking(null)
            void send()
          }}
        />
      )}
    </main>
  )
}
