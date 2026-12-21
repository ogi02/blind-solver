import type { Ref } from 'react'

/** The scrambles of an MBLD set, one for each cube. */
export function ScrambleList({ scrambles, ref }: { scrambles: readonly string[]; ref?: Ref<HTMLOListElement> }) {
  return (
    <ol ref={ref} className="grid gap-2 lg:grid-cols-2">
      {scrambles.map((scramble, i) => (
        <li
          key={i}
          className="flex gap-3 rounded-button border border-border bg-surface px-3.5 py-3 font-mono text-sm leading-[21px] font-medium"
        >
          <span className="w-6.5 shrink-0 font-bold text-muted">{i + 1}</span>
          <span>{scramble}</span>
        </li>
      ))}
    </ol>
  )
}
