// Drawings of a cube in any state: `Cube3D` from one side, and `FlatCube` with all six faces.
import type { MouseEvent, ReactNode } from 'react'
import type { CubeState } from '../cube'
import { faceOfIndex, FACES, type Face } from '../cube/geometry.ts'
import type { Colour } from '../settings/schema.ts'
import { useFaceColours } from './colours.ts'
import {
  CUBE_BOX, faceCorners, flatBox, FLAT_CELL, flatCentre, flatFace, onSticker, stickerCorners, viewOfFace, visiblePlaces,
  type Point, type View,
} from './projection.ts'

/** Without any of these, a sticker is shown in its colour. */
export type StickerLook = { grey?: boolean; letter?: string; outline?: boolean }

type PictureProps = {
  state: CubeState
  /** `place` is where the sticker is now, `home` where it belongs: letters go by place, colours by home. */
  look?: (place: number, home: number) => StickerLook
  /** What the picture shows. Without it, screen readers skip the picture. */
  label?: string
  /** Where the picture was tapped, in its own coordinates. */
  onTap?: (point: Point) => void
  /** Drawn on top, such as arrows. */
  children?: ReactNode
}

const FILLS: Record<Colour, string> = {
  white: 'fill-sticker-white',
  orange: 'fill-sticker-orange',
  green: 'fill-sticker-green',
  red: 'fill-sticker-red',
  blue: 'fill-sticker-blue',
  yellow: 'fill-sticker-yellow',
}

const shapeClass = (colours: Record<Face, Colour>, { n }: CubeState, home: number, { grey, outline }: StickerLook) =>
  `${grey ? 'fill-sticker-grey' : FILLS[colours[faceOfIndex(n, home)]]} ${outline ? 'stroke-accent' : ''}`

function Letter({ look, transform, size }: { look: StickerLook; transform: string; size: number }) {
  if (!look.letter) return null
  return (
    <text
      transform={transform}
      fontSize={size}
      dy=".36em"
      textAnchor="middle"
      className={`font-mono font-bold ${look.grey ? 'fill-text' : 'fill-on-sticker'}`}
    >
      {look.letter}
    </text>
  )
}

type Box = { x: number; y: number; width: number; height: number }

function Picture({ box, label, onTap, children }: { box: Box; children: ReactNode } & Pick<PictureProps, 'label' | 'onTap'>) {
  const tap = ({ currentTarget, clientX, clientY }: MouseEvent<SVGSVGElement>) => {
    const { left, top, width, height } = currentTarget.getBoundingClientRect()
    onTap?.([box.x + ((clientX - left) / width) * box.width, box.y + ((clientY - top) / height) * box.height])
  }
  return (
    <svg
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      onClick={onTap && tap}
      className={`block h-auto w-full select-none ${onTap ? 'cursor-pointer' : ''}`}
    >
      {children}
    </svg>
  )
}

const points = (corners: readonly Point[]) => corners.map((corner) => corner.map((value) => value.toFixed(2)).join()).join(' ')

export function Cube3D({ state, view = 'front', look, children, ...rest }: PictureProps & { view?: View }) {
  const { n, stickers } = state
  const colours = useFaceColours()
  return (
    <Picture box={CUBE_BOX} {...rest}>
      {FACES.filter((face) => viewOfFace(face) === view).map((face) => (
        <polygon key={face} points={points(faceCorners(n, view, face))} strokeWidth={2} strokeLinejoin="round" className="fill-cube-body stroke-cube-body" />
      ))}
      {visiblePlaces(n, view).map((place) => {
        const home = stickers[place]
        const sticker = look?.(place, home) ?? {}
        return (
          <g key={place} data-place={place}>
            <polygon points={points(stickerCorners(n, view, place))} strokeWidth={5} strokeLinejoin="round" className={shapeClass(colours, state, home, sticker)} />
            <Letter look={sticker} transform={onSticker(n, view, place)} size={1.3} />
          </g>
        )
      })}
      {children}
    </Picture>
  )
}

/** A sticker is 26 wide. Larger letters are for big cubes on a phone, where only a few stickers have one. */
export function FlatCube({ state, look, letterSize = 20, children, ...rest }: PictureProps & { letterSize?: number }) {
  const { n, stickers } = state
  const colours = useFaceColours()
  return (
    <Picture box={flatBox(n)} {...rest}>
      {FACES.map((face) => {
        const [x, y] = flatFace(n, face)
        return <rect key={face} x={x - 2} y={y - 2} width={n * FLAT_CELL + 4} height={n * FLAT_CELL + 4} rx={5} className="fill-cube-body" />
      })}
      {Array.from(stickers, (home, place) => {
        const [x, y] = flatCentre(n, place)
        const sticker = look?.(place, home) ?? {}
        return (
          <g key={place} data-place={place}>
            <rect x={x - 13} y={y - 13} width={26} height={26} rx={4} strokeWidth={4} className={shapeClass(colours, state, home, sticker)} />
            <Letter look={sticker} transform={`translate(${x} ${y})`} size={letterSize} />
          </g>
        )
      })}
      {children}
    </Picture>
  )
}
