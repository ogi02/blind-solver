import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { displayAlg, letterOfSticker, pieceName, stickerName, toDisplay } from '../cube'
import { useUserSettings } from '../settings/store.ts'
import type { AlgPicture as Picture, AlgStep, Caption } from './algSteps.ts'
import type { StickerLook } from './CubePicture.tsx'
import { CubePair, StepByStep, StillSteps } from './Steps.tsx'

const LAYER_SLICES = 'Mr'

/** What an alg does on the cube: still pictures, or one step at a time for commutators and for four steps on a big cube. */
export function AlgPicture({ picture }: { picture: Picture }) {
  const { t } = useTranslation()
  const [{ letters, sliceStyle }] = useUserSettings()
  const { kind, size, steps, isColoured, lettered, outlined, followed } = picture

  const letterAt = (place: number) => toDisplay(letterOfSticker(size, place)!.letter, letters)
  /** The user's letter and the name, such as "J (FR)". */
  const nameOf = (place: number) => {
    const { type, letter } = letterOfSticker(size, place)!
    return `${letterAt(place)} (${stickerName(size, type, letter)})`
  }
  const pieceOf = (place: number) => {
    const { type, letter } = letterOfSticker(size, place)!
    return pieceName(size, type, letter)
  }
  const look = (place: number, home: number): StickerLook => ({
    grey: !isColoured(place, home),
    letter: lettered.has(place) ? letterAt(place) : undefined,
    outline: outlined.has(home),
  })
  const layerName = (layer: string) => t(LAYER_SLICES.includes(layer) ? 'algPicture.slice' : 'algPicture.layer', { name: displayAlg(layer, size, sliceStyle) })

  const say = (caption: Caption) => {
    switch (caption.text) {
      case 'centers':
        return t('algPicture.centers')
      case 'stays':
        return t('algPicture.stays', { layer: layerName(caption.layer) })
      case 'solvedAfter':
        return t('algPicture.solvedAfter', { layer: layerName(caption.layer), a: nameOf(caption.at[0]), b: nameOf(caption.at[1]) })
      case 'cycle':
        return t('algPicture.cycle', { places: caption.at.map(nameOf).join(' → ') })
      case 'flip':
      case 'cw':
      case 'ccw':
        return t(`algPicture.${caption.text}`, { pieces: caption.at.map(pieceOf).join(', ') })
      case 'others':
        return t('algPicture.others', { a: pieceOf(caption.at[0]), b: pieceOf(caption.at[1]) })
      case 'swap':
        return t('algPicture.swapped', { a: nameOf(caption.at[0]), b: nameOf(caption.at[1]) })
      default:
        return t(`algPicture.${caption.text}`, { a: nameOf(caption.at[0]), b: caption.at.length > 1 ? nameOf(caption.at[1]) : '' })
    }
  }
  const where = ({ state }: AlgStep) =>
    followed
      .map((home) => {
        const place = state.stickers.indexOf(home)
        return place === home ? t('algPicture.isHome', { a: nameOf(home) }) : t('algPicture.isAt', { a: nameOf(home), b: nameOf(place) })
      })
      .join(' ')

  const isStepped = kind === 'commutator' || (kind === 'setup' && size > 3)
  const views = steps.map((step) => ({
    picture: <CubePair state={step.state} look={look} arrows={step.arrows} marks={step.marks} label={isStepped ? undefined : where(step)} />,
    text: (
      <>
        <p>
          {step.kind !== 'extra' && <b className="mr-1">{t(`algPicture.${step.kind}`)}{step.name && step.name !== step.moves && `: ${step.name}`} </b>}
          {step.moves && (
            <span lang="en" translate="no" className="font-mono wrap-anywhere [word-spacing:-0.15em]">
              {displayAlg(step.moves, size, sliceStyle)}
            </span>
          )}
        </p>
        {step.captions.length > 0 && <p>{step.captions.map(say).join(' ')}</p>}
        {isStepped && <p className="text-[13px] text-muted">{where(step)}</p>}
      </>
    ),
  }))
  const label = t('algPicture.label')
  return isStepped ? <StepByStep steps={views} label={label} /> : <StillSteps steps={views} label={label} isWide={size > 3} />
}

/** Open from the start, or behind a button. */
export function AlgPictureToggle({ picture, isOpen: startsOpen }: { picture: Picture; isOpen: boolean }) {
  const { t } = useTranslation()
  const [isOpen, setOpen] = useState(false)
  const id = useId()
  if (startsOpen) return <AlgPicture picture={picture} />
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined}
        onClick={() => setOpen(!isOpen)}
        className="min-h-11 self-start text-sm font-semibold text-accent-text"
      >
        {t(isOpen ? 'algPicture.hide' : 'algPicture.show')}
      </button>
      {isOpen && (
        <div id={id}>
          <AlgPicture picture={picture} />
        </div>
      )}
    </>
  )
}
