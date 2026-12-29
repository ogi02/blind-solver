import type { Ref } from 'react'

type ScrambleListProps = {
  scrambles: readonly string[]
  /** For scrambling. The previous ones are only looked up. */
  isLarge?: boolean
  ref?: Ref<HTMLOListElement>
}

/** The scrambles of an MBLD set, one for each cube. */
export function ScrambleList({ scrambles, isLarge, ref }: ScrambleListProps) {
  return (
    <ol ref={ref} className="grid gap-2 lg:grid-cols-2">
      {scrambles.map((scramble, i) => (
        <li
          key={i}
          className={`flex gap-3 rounded-button border border-border bg-surface px-3.5 py-3 font-mono font-medium ${isLarge ? 'text-lg leading-7' : 'text-sm leading-[21px]'}`}
        >
          <span className={`${isLarge ? 'w-8.5' : 'w-6.5'} shrink-0 font-bold text-muted`}>{i + 1}</span>
          <span>{scramble}</span>
        </li>
      ))}
    </ol>
  )
}
