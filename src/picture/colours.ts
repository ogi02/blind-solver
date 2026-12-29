// Which colour each face has. Pictures and texts both ask here, so that they always agree.
import { useTranslation } from 'react-i18next'
import { FACE_FRAME, FACES, type Face, type Vector } from '../cube/geometry.ts'
import { colourWord, type ColourForm } from '../i18n/colourWords.ts'
import type { Colour, Orientation } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'

/** With white on top and green in front. */
const STANDARD: Record<Face, Colour> = { U: 'white', L: 'orange', F: 'green', R: 'red', B: 'blue', D: 'yellow' }

const directionOf = (colour: Colour) => FACE_FRAME[FACES.find((face) => STANDARD[face] === colour)!].normal
const colourAt = (direction: Vector) => STANDARD[FACES.find((face) => FACE_FRAME[face].normal.every((value, axis) => value === direction[axis]))!]

/** The same cube, held with these colours on top and in front. */
export function faceColours({ top, front }: Orientation): Record<Face, Colour> {
  const [up, forward] = [directionOf(top), directionOf(front)]
  const right: Vector = [up[1] * forward[2] - up[2] * forward[1], up[2] * forward[0] - up[0] * forward[2], up[0] * forward[1] - up[1] * forward[0]]
  const colourOf = (face: Face) => {
    const [x, y, z] = FACE_FRAME[face].normal
    const along = (axis: 0 | 1 | 2) => x * right[axis] + y * up[axis] + z * forward[axis]
    return colourAt([along(0), along(1), along(2)])
  }
  return Object.fromEntries(FACES.map((face) => [face, colourOf(face)])) as Record<Face, Colour>
}

/** The colours of the faces as the user holds the cube. */
export const useFaceColours = () => faceColours(useUserSettings()[0].orientation)

/** Names the colour of a face, in the language of the app. */
export function useColourWord() {
  const { i18n } = useTranslation()
  const colours = useFaceColours()
  return (face: Face, form?: ColourForm) => colourWord(i18n.language, colours[face], form)
}

/** "Hold the cube with … on top and … in front." */
export function useHoldText() {
  const { t } = useTranslation()
  const colour = useColourWord()
  return t('orientation.hold', { withTop: colour('U', 'with'), front: colour('F') })
}
