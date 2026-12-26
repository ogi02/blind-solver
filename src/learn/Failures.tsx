import { Fragment, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { letterOfSticker, pieceName, type CubeState } from '../cube'
import type { StickerLook } from '../picture/CubePicture.tsx'
import { CubePair } from '../picture/Steps.tsx'
import { FAILURES, wrongPlaces } from './failures.ts'

function FailurePicture({ state, label }: { state: CubeState; label?: (pieces: string) => string }) {
  const wrong = wrongPlaces(state)
  const look = (place: number): StickerLook => ({ grey: !wrong.has(place) })
  const names = [...wrong].map((place) => {
    const { type, letter } = letterOfSticker(3, place)!
    return pieceName(3, type, letter)
  })
  return <CubePair state={state} look={look} label={label?.([...new Set(names)].join(', '))} />
}

/** Pictures of what can be left after a solve. The one that is tapped opens below its row. */
export function Failures({ items }: { items: readonly { id: string; title: string; body: ReactNode }[] }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="grid grid-flow-row-dense grid-cols-2 gap-2.5 md:grid-cols-4">
      {items.map(({ id, title, body }) => {
        const isOpen = open === id
        return (
          <Fragment key={id}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={isOpen ? `fail-${id}` : undefined}
              onClick={() => setOpen(isOpen ? null : id)}
              className={`flex flex-col gap-2 rounded-card border-2 bg-surface p-2.5 ${isOpen ? 'border-accent-strong' : 'border-border'}`}
            >
              <FailurePicture state={FAILURES[id]} />
              <span className="text-center text-sm leading-[19px] font-semibold">{title}</span>
            </button>
            {isOpen && (
              <section id={`fail-${id}`} aria-label={title} className="col-span-full flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
                <FailurePicture state={FAILURES[id]} label={(pieces) => t('start.wrongPieces', { pieces })} />
                <h3 className="font-semibold">{t('start.causes')}</h3>
                {body}
              </section>
            )}
          </Fragment>
        )
      })}
    </div>
  )
}
