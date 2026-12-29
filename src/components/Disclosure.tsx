import { useId, type ReactNode } from 'react'
import { Icon } from './Icon.tsx'

type DisclosureProps = {
  title: string
  /** Below the title. */
  note?: string
  isOpen: boolean
  onToggle: (isOpen: boolean) => void
  children: ReactNode
}

/** A row that opens what belongs to it, in the same card. */
export function Disclosure({ title, note, isOpen, onToggle, children }: DisclosureProps) {
  const id = useId()
  return (
    <section aria-labelledby={`${id}-title`} className="rounded-card border border-border bg-surface">
      <h2>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? `${id}-content` : undefined}
          onClick={() => onToggle(!isOpen)}
          className="flex min-h-13 w-full items-center gap-3 rounded-card px-3.5 py-2.5 text-left -outline-offset-2"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span id={`${id}-title`} className="font-semibold">
              {title}
            </span>
            {note && (
              <span className="text-[13px] leading-[19px] text-muted">
                {note}
              </span>
            )}
          </span>
          <span className={`shrink-0 ${isOpen ? '-rotate-90' : 'rotate-90'}`}>
            <Icon name="forward" size={16} />
          </span>
        </button>
      </h2>
      {isOpen && (
        <div id={`${id}-content`} className="border-t border-surface-2">
          {children}
        </div>
      )}
    </section>
  )
}
