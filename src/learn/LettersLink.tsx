import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import type { PieceType } from '../cube'

export const textLink = 'inline-flex min-h-11 items-center font-semibold text-accent-text'

/** To the Letters page, which leads back to where it was opened. */
export function LettersLink({ type, className = `${textLink} self-start`, children }: { type?: PieceType; className?: string; children: ReactNode }) {
  const { pathname, search } = useLocation()
  return (
    <Link to={`/learn/letters${type === 'corner' ? '?type=corner' : ''}`} state={{ from: pathname + search }} className={className}>
      {children}
    </Link>
  )
}
