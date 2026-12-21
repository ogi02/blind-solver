import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useParams } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { LETTER_PRESETS, methodName, schemeOf } from '../settings/labels.ts'
import { ALL_PIECE_TYPES, setOnlyMethod } from '../settings/schema.ts'
import { useDeviceSettings, useUserSettings } from '../settings/store.ts'
import { useAccount } from '../sync/account.ts'
import { ActiveMethodChips } from './settingsDetails.tsx'

const STEPS = ['letters', 'methods', 'done'] as const
/** Each step has an address, so the phone's back button goes one step back. */
const pathOf = (step: number) => (step === 0 ? '/setup' : `/setup/${STEPS[step]}`)

function SchemeChoice() {
  const { t } = useTranslation()
  const [{ letters }, set] = useUserSettings()
  return (
    <div role="radiogroup" aria-label={t('settings.letterScheme')} className="flex flex-col gap-2.5">
      {(['speffz', 'zForX'] as const).map((preset) => (
        <label
          key={preset}
          className="relative flex cursor-pointer flex-col gap-1.5 rounded-card border-[1.5px] border-border bg-surface px-4 py-3.5 has-checked:border-accent-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-strong"
        >
          <input
            type="radio"
            name="scheme"
            checked={schemeOf(letters) === preset}
            onChange={() => set((s) => ({ ...s, letters: LETTER_PRESETS[preset] }))}
            className="absolute inset-0 cursor-pointer appearance-none opacity-0"
          />
          <span className="font-semibold">{t(`schemes.${preset}`)}</span>
          <span aria-hidden="true" className="font-mono text-[13px] tracking-wider text-muted">
            {`A B C D … V W ${LETTER_PRESETS[preset].at(-1)}`}
          </span>
        </label>
      ))}
    </div>
  )
}

function Summary() {
  const { t } = useTranslation()
  const [{ letters, active }] = useUserSettings()
  const rows = [
    [t('settings.letters'), t(`schemes.${schemeOf(letters)}`)],
    ...ALL_PIECE_TYPES.map((type) => [t(`pieces.${type}`), methodName(type, active[type])]),
  ]
  return (
    <dl className="divide-y divide-surface-2 rounded-card border border-border bg-surface px-4 py-1.5 text-sm">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-4 py-2.5">
          <dt className="text-muted">{name}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Shown once, on the first start. */
export function SetupPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [, setDevice] = useDeviceSettings()
  const { email, lastSync } = useAccount()
  const params = useParams()
  const step = params.step ? STEPS.findIndex((name) => name === params.step) : 0
  // Choices made here would replace the ones in the account, so those have to be loaded first.
  if (email !== null && lastSync === null) return <Navigate to="/login" replace />
  if (step < 0) return <Navigate to="/setup" replace />
  const name = STEPS[step]
  const isLast = step === STEPS.length - 1

  const next = () => {
    if (!isLast) return void navigate(pathOf(step + 1))
    setDevice((s) => ({ ...s, setupDone: true }))
    // Asks the browser not to clear the data when space runs low.
    void navigator.storage?.persist?.()
    void navigate('/', { replace: true })
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-[calc(24px+env(safe-area-inset-top))] pb-[calc(24px+env(safe-area-inset-bottom))]">
      <title>{`${t(`setup.${name}Title`)} · Blind Learner`}</title>
      <div aria-hidden="true" className="flex gap-1.5">
        {STEPS.map((other, index) => (
          <span key={other} className={`h-1 flex-1 rounded-full ${index <= step ? 'bg-accent-strong' : 'bg-surface-2'}`} />
        ))}
      </div>
      <p className="mt-4 text-[13px] text-muted">{t('setup.step', { step: step + 1, total: STEPS.length })}</p>
      <h1 tabIndex={-1} className="mt-1.5 text-[26px] leading-8 font-bold outline-none">
        {t(`setup.${name}Title`)}
      </h1>
      <p className="mt-1.5 mb-5 text-muted">{t(`setup.${name}Text`)}</p>
      <div className="flex flex-1 flex-col gap-3.5 pb-6">
        {name === 'letters' && <SchemeChoice />}
        {name === 'methods' && <ActiveMethodChips choose={setOnlyMethod} />}
        {name === 'done' && <Summary />}
      </div>
      <div className="flex gap-2.5">
        {step > 0 && (
          <button type="button" className={`${secondaryButton} flex-1`} onClick={() => void navigate(pathOf(step - 1))}>
            {t('common.back')}
          </button>
        )}
        <button type="button" className={`${primaryButton} flex-2`} onClick={next}>
          {t(isLast ? 'setup.start' : 'setup.continue')}
        </button>
      </div>
    </main>
  )
}
