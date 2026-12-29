// The piece types under two headings, so that everyone sees which ones only big cubes have.
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { PieceType } from '../cube'
import { pieceHeading } from './labels.ts'
import { ALL_PIECE_TYPES, PIECE_GROUPS } from './schema.ts'

type PieceGroupsProps = {
  /** The types to show. A group without any has no heading. */
  types?: readonly PieceType[]
  /** Below the heading of the big cubes. */
  bigCubesNote?: string
  /** First in the group of the big cubes, which is then always shown. */
  bigCubesFirst?: ReactNode
  children: (type: PieceType) => ReactNode
}

export function PieceGroups({ types = ALL_PIECE_TYPES, bigCubesNote, bigCubesFirst, children }: PieceGroupsProps) {
  const { t } = useTranslation()
  return PIECE_GROUPS.map((group) => {
    const shown = group.types.filter((type) => types.includes(type))
    const first = group.id === 'big' && bigCubesFirst
    if (!shown.length && !first) return null
    return (
      <section key={group.id} className="flex flex-col gap-3.5">
        <div>
          <h2 className="font-semibold">{t(`pieceGroups.${group.id}`)}</h2>
          {group.id === 'big' && bigCubesNote && <p className="mt-0.5 text-[13px] text-muted">{bigCubesNote}</p>}
        </div>
        {first}
        {shown.map((type) => (
          <div key={type}>
            <h3 className="mb-1.5 text-[13px] font-semibold text-muted">{pieceHeading(t, type)}</h3>
            {children(type)}
          </div>
        ))}
      </section>
    )
  })
}
