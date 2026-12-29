import { useContext, type ReactNode } from 'react'
import { Place } from './usePlace.ts'

/** What is inside keeps its state under this name. Needed for everything that can be on a page more than once. */
export function PlaceScope({ name, children }: { name: string | number; children: ReactNode }) {
  const { entry, isBack, scope } = useContext(Place)
  return <Place value={{ entry, isBack, scope: `${scope}${name}/` }}>{children}</Place>
}
