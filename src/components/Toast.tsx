type ToastProps = {
  /** `null` hides the toast. Keep it mounted: screen readers only announce changes to an existing status element. */
  message: string | null
  actionLabel?: string
  onAction?: () => void
  dismissLabel?: string
  onDismiss?: () => void
  /** For screens with buttons at the bottom. */
  atTop?: boolean
}

const buttonClass = 'min-h-11 min-w-11 rounded-chip px-3 font-semibold focus-visible:outline-bg'

export function Toast({ message, actionLabel, onAction, dismissLabel, onDismiss, atTop }: ToastProps) {
  const visible = message !== null
  return (
    <div
      className={
        visible
          ? `${atTop ? 'top-[calc(12px+env(safe-area-inset-top))]' : 'bottom-[calc(var(--bottom-nav-height)+12px+env(safe-area-inset-bottom))] lg:bottom-5'} fixed inset-x-5 z-50 mx-auto flex max-w-md items-center gap-2 rounded-button bg-text py-1.5 pr-2 pl-4 text-bg`
          : 'sr-only'
      }
    >
      <span role="status" className="flex-1">
        {message}
      </span>
      {visible && actionLabel && (
        <button type="button" className={`${buttonClass} underline underline-offset-4`} onClick={onAction}>
          {actionLabel}
        </button>
      )}
      {visible && dismissLabel && (
        <button type="button" className={buttonClass} aria-label={dismissLabel} onClick={onDismiss}>
          <span aria-hidden="true">✕</span>
        </button>
      )}
    </div>
  )
}
