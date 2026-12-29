import { Fragment, useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigationType, useSearchParams } from 'react-router'
import { letterOfSticker, pieceName, type CubeState } from '../cube'
import type { StickerLook } from '../picture/CubePicture.tsx'
import { CubePair } from '../picture/Steps.tsx'
import { FailsScrambler } from './FailsLink.tsx'
import { getFailures, wrongPlaces } from './failures.ts'

function FailurePicture({ state }: { state: CubeState }) {
  const wrong = wrongPlaces(state)
  const look = (place: number): StickerLook => ({ grey: !wrong.has(place) })
  return <CubePair state={state} look={look} />
}

const wrongPieces = (state: CubeState) => {
  const names = [...wrongPlaces(state)].map((place) => {
    const { type, letter } = letterOfSticker(3, place)!
    return pieceName(3, type, letter)
  })
  return [...new Set(names)].join(', ')
}

/** Pictures of what can be left after a solve. The one that is tapped opens below its row. It is in the address, so that the way back leads to it. */
export function Failures({ items }: { items: readonly { id: string; title: string; body: ReactNode }[] }) {
  const { t } = useTranslation()
  const failures = getFailures()
  const { state } = useLocation()
  const [params, setParams] = useSearchParams()
  const open = params.get('picture')
  const tile = useRef<HTMLButtonElement>(null)
  const details = useRef<HTMLElement>(null)
  const setOpen = (id: string | null) => setParams(id ? { picture: id } : {}, { replace: true, state, preventScrollReset: true, flushSync: true })

  /** Where the picture was on the screen when it was tapped. When the browser goes back, it scrolls by itself. */
  const isBack = useNavigationType() === 'POP'
  const shouldShow = useRef<{ top?: number } | null>(isBack ? null : {})
  useEffect(() => {
    const show = shouldShow.current
    shouldShow.current = null
    if (!show || !tile.current) return
    // The causes of another picture above may be gone: this one stays where it was, unless its first cause needs the room.
    if (show.top !== undefined) window.scrollBy(0, tile.current.getBoundingClientRect().top - show.top)
    details.current?.querySelector('li')?.scrollIntoView({ block: 'nearest' })
    tile.current.scrollIntoView({ block: 'nearest' })
  }, [open])

  return (
    <div className="grid grid-flow-row-dense grid-cols-2 gap-2.5 [overflow-anchor:none] md:grid-cols-4">
      {items.map(({ id, title, body }) => {
        const isOpen = open === id
        return (
          <Fragment key={id}>
            <button
              ref={isOpen ? tile : undefined}
              type="button"
              aria-expanded={isOpen}
              aria-controls={isOpen ? `fail-${id}` : undefined}
              onClick={(event) => {
                shouldShow.current = isOpen ? null : { top: event.currentTarget.getBoundingClientRect().top }
                setOpen(isOpen ? null : id)
              }}
              className={`flex scroll-mt-[calc(8px+env(safe-area-inset-top))] flex-col gap-2 rounded-card border-2 bg-surface p-2.5 ${isOpen ? 'border-accent-strong' : 'border-border'}`}
            >
              <FailurePicture state={failures[id]} />
              <span className="text-center text-sm leading-[19px] font-semibold">{title}</span>
            </button>
            {isOpen && (
              <section
                ref={details}
                id={`fail-${id}`}
                aria-label={title}
                className="col-span-full flex flex-col gap-3 rounded-card border border-border bg-surface p-4 [&_li]:scroll-mb-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+8px)] lg:[&_li]:scroll-mb-2"
              >
                <p className="sr-only">{t('start.wrongPieces', { pieces: wrongPieces(failures[id]) })}</p>
                <h2 className="font-semibold">{t('start.causes')}</h2>
                {body}
                <FailsScrambler />
              </section>
            )}
          </Fragment>
        )
      })}
    </div>
  )
}
