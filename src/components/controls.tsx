// Form controls and list rows from the design's component board.
import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from './Icon.tsx'

type Option<T extends string> = { value: T; label: string }

type ChoiceProps<T extends string> = {
  label: string
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
}

const focusRing = 'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-strong'

/** Radio inputs underneath, so arrow keys and screen readers work as usual. */
export function SegmentedControl<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.5 rounded-chip bg-surface-2 p-0.5">
      {options.map((option) => (
        <label
          key={option.value}
          className={`relative flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg px-2.5 text-[13px] font-semibold has-checked:bg-surface ${focusRing}`}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="absolute inset-0 cursor-pointer appearance-none opacity-0"
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

export const chip = `relative flex min-h-11 cursor-pointer items-center rounded-xl border-[1.5px] border-border bg-surface px-4 text-sm font-semibold has-checked:border-accent-strong has-checked:bg-accent has-checked:text-on-accent ${focusRing}`

export function Chips<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <label key={option.value} className={chip}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="absolute inset-0 cursor-pointer appearance-none opacity-0"
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

type MultiChipsProps<T extends string> = {
  label: string
  options: readonly Option<T>[]
  selected: readonly T[]
  /** Stays selected and cannot be switched off. */
  locked: T | null
  onToggle: (value: T) => void
}

export function MultiChips<T extends string>({ label, options, selected, locked, onToggle }: MultiChipsProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <label key={option.value} className={`${chip} has-disabled:cursor-default`}>
          <input
            type="checkbox"
            checked={selected.includes(option.value)}
            disabled={option.value === locked}
            onChange={() => onToggle(option.value)}
            className="absolute inset-0 cursor-pointer appearance-none opacity-0 disabled:cursor-default"
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

export function Section({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-[13px] font-semibold text-muted">{title}</h2>
      <div className="divide-y divide-surface-2 rounded-card border border-border bg-surface">{children}</div>
      {note && <div className="mx-1 mt-1.5 flex flex-col gap-1.5 text-xs text-muted">{note}</div>}
    </section>
  )
}

const row = 'flex min-h-13 items-center gap-3 px-3.5 py-2'

/** `canWrap`: as wide as its longest word at least, so that a control goes to the next line before it covers the text. */
function RowText({ label, hint, canWrap }: { label: string; hint?: string; canWrap?: boolean }) {
  return (
    <span className={`flex flex-1 flex-col gap-0.5 ${canWrap ? 'min-w-min' : 'min-w-0'}`}>
      <span>{label}</span>
      {hint && <span className="text-xs leading-[17px] text-muted">{hint}</span>}
    </span>
  )
}

/** Wraps onto a second line when label and control do not fit next to each other. */
export function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className={`${row} flex-wrap`}>
      <RowText label={label} hint={hint} canWrap />
      {children}
    </div>
  )
}

export function LinkRow({ to, state, label, hint, value }: { to: string; state?: unknown; label: string; hint?: string; value?: string }) {
  return (
    <Link to={to} state={state} className={`${row} -outline-offset-2`}>
      <RowText label={label} hint={hint} />
      <span className="flex items-center gap-1.5 text-right text-sm text-muted">
        {value}
        <Icon name="forward" size={16} />
      </span>
    </Link>
  )
}

type SwitchRowProps = { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }

export function SwitchRow({ label, hint, checked, onChange }: SwitchRowProps) {
  const id = useId()
  return (
    <div className={row}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span id={id}>{label}</span>
        {hint && (
          <span id={`${id}-hint`} className="text-xs leading-[17px] text-muted">
            {hint}
          </span>
        )}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onClick={() => onChange(!checked)}
        // The track is 32px tall; the pseudo-element makes the touch target 44px.
        className={`relative h-8 w-13 shrink-0 rounded-full after:absolute after:inset-x-0 after:-inset-y-1.5 ${checked ? 'bg-accent-strong' : 'bg-surface-2'}`}
      >
        <span
          className={`absolute top-1 left-1 size-6 rounded-full transition-transform ${checked ? 'translate-x-5 bg-on-accent' : 'bg-muted'}`}
        />
      </button>
    </div>
  )
}

export const primaryButton =
  'flex min-h-13 items-center justify-center rounded-button bg-accent px-4 text-base font-semibold text-on-accent'
export const secondaryButton =
  'flex min-h-13 items-center justify-center rounded-button border border-border px-4 text-base font-medium'
