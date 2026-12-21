type ToastProps = {
  message: string
  actionLabel?: string
  onAction?: () => void
  dismissLabel?: string
  onDismiss?: () => void
}

const buttonClass = 'min-h-11 rounded-chip px-3 font-semibold focus-visible:outline-bg'

export function Toast({ message, actionLabel, onAction, dismissLabel, onDismiss }: ToastProps) {
  return (
    <div className="fixed inset-x-5 bottom-[calc(20px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-2 rounded-button bg-text py-1.5 pr-2 pl-4 text-bg">
      <span role="status" className="flex-1">
        {message}
      </span>
      {actionLabel && (
        <button type="button" className={`${buttonClass} underline underline-offset-4`} onClick={onAction}>
          {actionLabel}
        </button>
      )}
      {dismissLabel && (
        <button type="button" className={buttonClass} aria-label={dismissLabel} onClick={onDismiss}>
          <span aria-hidden="true">✕</span>
        </button>
      )}
    </div>
  )
}
