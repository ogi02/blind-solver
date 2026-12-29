import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'

type DialogProps = {
  title: string
  onClose: () => void
  /** The id of a text that screen readers read together with the title. */
  describedBy?: string
  children: ReactNode
}

/** Open while mounted. Escape closes it; the browser keeps the focus inside and gives it back. */
export function Dialog({ title, onClose, describedBy, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  // Closed before it leaves the page, because the browser gives the focus back only then.
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // Browsers close it themselves when Escape is pressed again after `onClose` kept it open.
      onClose={() => {
        if (!ref.current || ref.current.open) return
        ref.current.showModal()
        onClose()
      }}
      className="m-auto w-[calc(100%-40px)] max-w-md rounded-[20px] border border-border bg-surface-2 p-4.5 text-text backdrop:bg-black/60"
    >
      <div className="flex flex-col gap-3.5">
        <h2 id={titleId} className="text-lg font-bold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  )
}

export const dangerButton =
  'flex min-h-13 items-center justify-center rounded-button bg-danger px-4 text-base font-semibold text-bg'
