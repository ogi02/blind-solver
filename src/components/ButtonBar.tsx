import type { ReactNode } from 'react'

/** The buttons at the end of a form, in sight above the navigation on phones, where the thumb is. */
export function ButtonBar({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`sticky bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom))] -mx-5 border-t border-surface-2 bg-bg px-5 py-3 lg:bottom-0 ${className}`}
    >
      {children}
    </div>
  )
}
