import { useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { secondaryButton, SegmentedControl } from '../components/controls.tsx'
import { letterOfSticker, letterTable, pieceName, solvedCube, SPEFFZ, stickerName, stickerOfLetter, toDisplay, type CubeSize, type PieceType } from '../cube'
import { faceOfIndex, FACES, pieceStickers } from '../cube/geometry.ts'
import { capitalized } from '../i18n/colourWords.ts'
import { useUserSettings } from '../settings/store.ts'
import { usePlaceState } from '../shell/usePlace.ts'
import { useColourWord } from './colours.ts'
import { Cube3D, FlatCube, type StickerLook } from './CubePicture.tsx'
import { flatPlaceAt, nearestFlatPlace, nearestPlace, placeAt, viewOfFace, type Point, type View } from './projection.ts'

/** The letters on cubes of several sizes, with a switch. The marked piece and the side that is shown stay. */
export function LetterPictures({ sizes, type }: { sizes: readonly CubeSize[]; type: PieceType }) {
  const { t } = useTranslation()
  const [size, setSize] = usePlaceState('size', sizes[0])
  return (
    <>
      {sizes.length > 1 && (
        <div className="self-center">
          <SegmentedControl
            label={t('cube.size')}
            options={sizes.map((one) => ({ value: `${one}`, label: `${one}x${one}` }))}
            value={`${size}`}
            onChange={(value) => setSize(Number(value) as CubeSize)}
          />
        </div>
      )}
      <LetterPicture size={size} type={type} />
    </>
  )
}

/**
 * The letters of one kind of piece, with the piece at `start` marked first. Tapping one marks its piece; the flat cube below also turns the
 * large one. With `isFlat` there is only the flat cube.
 */
export function LetterPicture({ size, type, start = 'A', isFlat }: { size: CubeSize; type: PieceType; start?: string; isFlat?: boolean }) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const colourWord = useColourWord()
  const [selected, setSelected] = usePlaceState('letter', start)
  const [view, setView] = usePlaceState<View>('side', 'front')
  const [isTextOpen, setTextOpen] = usePlaceState('text', false)
  const name = useId()
  const radios = useRef<HTMLDivElement>(null)

  const places = letterTable(size, type)
  const pieces = new Set(places.flatMap((place) => pieceStickers(size, place)))
  const marked = pieceStickers(size, stickerOfLetter(size, type, selected))
  const letterAtPlace = (place: number) => {
    const found = letterOfSticker(size, place)
    return found?.type === type ? found.letter : null
  }
  const display = (letter: string) => toDisplay(letter, letters)
  const look = (place: number): StickerLook => {
    const letter = letterAtPlace(place)
    return { grey: !pieces.has(place), letter: letter ? display(letter) : undefined, outline: marked.includes(place) }
  }

  const describe = (letter: string) => {
    const colour = (place: number) => colourWord(faceOfIndex(size, place), 'theMasculine')
    const stickers = pieceStickers(size, stickerOfLetter(size, type, letter))
    const lettered = stickers.flatMap((place) => {
      const own = letterAtPlace(place)
      return own ? [t('cube.sticker', { letter: display(own), colour: colour(place) })] : []
    })
    return t(`cube.${type}`, {
      name: type === 'corner' || type === 'edge' ? pieceName(size, type, letter) : stickerName(size, type, letter),
      stickers: lettered.join(', '),
      other: colour(stickers.at(-1)!),
    })
  }

  const showFace = (place: number) => setView(viewOfFace(faceOfIndex(size, place)))
  /** Moves the focus too, so that the arrow keys go on from there and the piece is announced. */
  const tap = (letter: string) => {
    setSelected(letter)
    radios.current?.querySelector<HTMLInputElement>(`[value=${letter}]`)?.focus({ preventScroll: true })
  }
  /** Also from a side of the piece that has no letter. */
  const letterOfPiece = (place: number) => pieceStickers(size, place).map(letterAtPlace).find((letter) => letter !== null)
  const tapCube = (point: Point) => {
    const tapped = placeAt(size, view, point)
    const shown = places.filter((place) => viewOfFace(faceOfIndex(size, place)) === view)
    const letter = tapped === null ? undefined : letterOfPiece(tapped)
    tap(letter ?? letterAtPlace(nearestPlace(size, view, shown, point))!)
  }
  const tapFlat = (point: Point) => {
    const place = flatPlaceAt(size, point)
    const letter = place === null ? undefined : letterOfPiece(place)
    if (letter) tap(letter)
    // Alone, it has small stickers and no large cube to turn: a near miss picks the nearest letter, as on the 3D cube.
    else if (isFlat) tap(letterAtPlace(nearestFlatPlace(size, places, point))!)
    if (place !== null) showFace(place)
  }

  const state = solvedCube(size)
  const flat = <FlatCube state={state} look={look} onTap={tapFlat} />
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-3">
      <div
        ref={radios}
        role="radiogroup"
        aria-label={t('cube.letters')}
        className="relative rounded-card has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-strong"
      >
        {isFlat ? flat : <Cube3D state={state} view={view} look={look} onTap={tapCube} />}
        {/* Radio inputs underneath, so arrow keys and screen readers work as usual. */}
        {[...SPEFFZ].map((letter) => (
          <input
            key={letter}
            type="radio"
            name={name}
            value={letter}
            aria-label={describe(letter)}
            checked={letter === selected}
            onChange={() => {
              setSelected(letter)
              showFace(stickerOfLetter(size, type, letter))
            }}
            className="pointer-events-none absolute inset-0 appearance-none opacity-0"
          />
        ))}
      </div>
      <p className="min-h-[2lh] text-center text-[15px]">{describe(selected)}</p>
      {!isFlat && (
        <>
          <button type="button" className={secondaryButton} onClick={() => setView(view === 'front' ? 'back' : 'front')}>
            {t(view === 'front' ? 'cube.showBack' : 'cube.showFront')}
          </button>
          {flat}
        </>
      )}
      <details open={isTextOpen} onToggle={(event) => setTextOpen(event.currentTarget.open)} className="rounded-card border border-border bg-surface px-3.5">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">{t('cube.asText')}</summary>
        <dl className="flex flex-col gap-1.5 pb-3">
          {FACES.map((face, index) => (
            <div key={face} className="flex gap-3.5">
              <dt className="w-26 shrink-0 text-muted">
                <span className="font-mono">{face}</span> · {capitalized(colourWord(face))}
              </dt>
              <dd lang="en" translate="no" className="font-mono font-bold text-accent-text">
                {[...display(SPEFFZ.slice(index * 4, index * 4 + 4))].join(' ')}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  )
}
