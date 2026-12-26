import { letterOfSticker, pieceName, stickerName, toDisplay, type CubeSize } from '../cube'
import { useUserSettings } from '../settings/store.ts'

/** How the texts name the lettered stickers, with the user's letters. */
export function usePlaceNames(size: CubeSize) {
  const [{ letters }] = useUserSettings()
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
  return { letterAt, nameOf, pieceOf }
}
