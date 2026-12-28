import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import { applyMoves, letterTable, parseMoves, PIECE_TYPES, solvedCube, SPEFFZ, type CubeSize } from '../cube'
import { faceOfIndex, FACES, pieceStickers, stickerIndex } from '../cube/geometry'
import css from '../index.css?raw'
import { deviceStore } from '../settings/store'
import { Cube3D, FlatCube, type StickerLook } from './CubePicture'
import { LetterPicture, LetterPictures } from './LetterPicture'
import { flatCentre, flatPlaceAt, nearestPlace, onSticker, placeAt, stickerCentre, stickerCorners, visiblePlaces, type Point, type View } from './projection'

const SIZES: CubeSize[] = [3, 4, 5]
const VIEWS: View[] = ['front', 'back']
const distance = ([a, b]: Point, [c, d]: Point) => Math.hypot(a - c, b - d)

const COLOURS = { white: 'U', orange: 'L', green: 'F', red: 'R', blue: 'B', yellow: 'D' } as const
/** What is drawn at every place: the face its colour belongs to, or "grey". */
const drawn = (container: Element) =>
  new Map<number, string>(
    [...container.querySelectorAll('[data-place]')].map((sticker) => {
      const colour = /fill-sticker-(\w+)/.exec(sticker.firstElementChild!.getAttribute('class')!)![1]
      return [Number(sticker.getAttribute('data-place')), COLOURS[colour as keyof typeof COLOURS] ?? colour]
    }),
  )

describe.each(SIZES)('%i layers', (n) => {
  test('the front shows U, F and R, the back the other three', () => {
    const faces = VIEWS.map((view) => [...new Set(visiblePlaces(n, view).map((place) => faceOfIndex(n, place)))].join(''))
    expect(faces).toEqual(['UFR', 'LBD'])
    expect(VIEWS.flatMap((view) => visiblePlaces(n, view))).toHaveLength(6 * n * n)
  })

  test('in 3D, the stickers of a piece are next to each other', () => {
    for (const view of VIEWS) {
      const visible = visiblePlaces(n, view)
      for (const place of visible) {
        for (const other of pieceStickers(n, place).slice(1).filter((one) => visible.includes(one))) {
          // Of the stickers on that face, none is closer to the edge between them than the one of the same piece.
          const gap = (one: number) =>
            Math.min(...stickerCorners(n, view, place).flatMap((a) => stickerCorners(n, view, one).map((b) => distance(a, b))))
          const onFace = visible.filter((one) => faceOfIndex(n, one) === faceOfIndex(n, other))
          expect(onFace.filter((one) => gap(one) < gap(other) - 1e-9)).toEqual([])
        }
      }
    }
  })

  test('the cube stands upright, with F on the left and R on the right', () => {
    const middle = Math.floor(n / 2)
    const at = (view: View, face: 'U' | 'F' | 'R' | 'L' | 'B' | 'D') => stickerCentre(n, view, stickerIndex(n, face, middle, middle))
    expect(at('front', 'U')[1]).toBeLessThan(at('front', 'F')[1])
    expect(at('front', 'F')[0]).toBeLessThan(at('front', 'R')[0])
    expect(at('back', 'D')[1]).toBeGreaterThan(at('back', 'B')[1])
    expect(at('back', 'B')[0]).toBeLessThan(at('back', 'L')[0])
  })

  test('a point on the flat cube gives its sticker, a point on the 3D cube the nearest one', () => {
    for (let place = 0; place < 6 * n * n; place++) {
      const [x, y] = flatCentre(n, place)
      expect(flatPlaceAt(n, [x + 14, y - 14])).toBe(place)
    }
    expect(flatPlaceAt(n, [5, 5])).toBeNull()
    for (const view of VIEWS) {
      const visible = visiblePlaces(n, view)
      for (const place of visible) {
        const centre = stickerCentre(n, view, place)
        expect(nearestPlace(n, view, visible, centre)).toBe(place)
        for (const corner of stickerCorners(n, view, place)) {
          // Just inside the corner, and in the gap outside it.
          const at = (part: number): Point => [centre[0] + (corner[0] - centre[0]) * part, centre[1] + (corner[1] - centre[1]) * part]
          expect(placeAt(n, view, at(0.98))).toBe(place)
          expect(placeAt(n, view, at(1.05))).toBeNull()
        }
      }
    }
  })

  test('no letter is upside down', () => {
    for (const view of VIEWS) {
      for (const place of visiblePlaces(n, view)) {
        const [a, b, c, d] = /\((.*)\)/.exec(onSticker(n, view, place))![1].split(' ').map(Number)
        // SVG counts y downwards, so the top of a letter is at -y; not mirrored either.
        expect(-d, `${view} ${place}`).toBeLessThan(0)
        expect(a * d - b * c, `${view} ${place}`).toBeGreaterThan(0)
      }
    }
  })

  test('both pictures show the colours of the cube model after an alg', () => {
    const state = applyMoves(solvedCube(n), parseMoves("R U F' L2 D B x", n))
    const flat = drawn(render(<FlatCube state={state} />).container)
    const solid = VIEWS.flatMap((view) => [...drawn(render(<Cube3D state={state} view={view} />).container)])
    const expected = new Map(Array.from(state.stickers, (home, place) => [place, faceOfIndex(n, home)]))
    expect(flat).toEqual(expected)
    expect(new Map(solid)).toEqual(expected)
  })
})

test('R brings the green stickers of the right column to the top', () => {
  const colours = drawn(render(<Cube3D state={applyMoves(solvedCube(3), parseMoves('R', 3))} />).container)
  const top = [...colours].filter(([place]) => faceOfIndex(3, place) === 'U')
  expect(top.map(([, colour]) => colour).join('')).toBe('UUFUUFUUF')
})

test('grey, letters and outlines go by place, and a label makes it a picture', () => {
  const look = (place: number): StickerLook => (place === 0 ? { grey: true } : place === 2 ? { letter: 'B', outline: true } : {})
  const { container } = render(<FlatCube state={solvedCube(3)} look={look} label="A cube" />)
  expect(screen.getByRole('img', { name: 'A cube' })).toBeInTheDocument()
  expect(drawn(container).get(0)).toBe('grey')
  expect(container.querySelector('[data-place="2"]')).toHaveTextContent('B')
  expect(container.querySelectorAll('.stroke-accent')).toHaveLength(1)
})

test('letters are readable on every sticker, in both themes', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const value = parseInt(hex.slice(at, at + 2), 16) / 255
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (a: string, b: string) => {
    const [low, high] = [luminance(a), luminance(b)].sort((one, other) => one - other)
    return (high + 0.05) / (low + 0.05)
  }
  const values = (token: string) => [...css.matchAll(new RegExp(`--${token}: (#\\w{6})`, 'g'))].map(([, hex]) => hex)
  const [ink] = values('color-on-sticker')
  for (const colour of Object.keys(COLOURS)) expect(contrast(values(`color-sticker-${colour}`)[0], ink), colour).toBeGreaterThan(4.5)
  // Light and dark.
  const [inks, greys] = [values('text'), values('sticker-grey')]
  expect(greys).toHaveLength(2)
  for (const [theme, grey] of greys.entries()) expect(contrast(grey, inks[theme])).toBeGreaterThan(4.5)
})

describe('the letter picture', () => {
  afterEach(() => deviceStore.set((settings) => ({ ...settings, language: 'en' })))
  const pictures = (container: HTMLElement) => [...container.querySelectorAll('svg')] as [SVGSVGElement, SVGSVGElement]
  const outlined = (picture: SVGSVGElement) =>
    [...picture.querySelectorAll('.stroke-accent')].map((shape) => Number(shape.parentElement!.getAttribute('data-place'))).sort((a, b) => a - b)
  // Much faster than by role.
  const radios = () => [...document.querySelectorAll<HTMLInputElement>('input[type=radio]')]
  const inOrder = (places: Iterable<number>) => [...places].sort((a, b) => a - b)
  const turnTo = (view: View) => {
    const button = screen.queryByText(`Show the ${view}`)
    if (button) fireEvent.click(button)
  }

  test.each(SIZES.flatMap((n) => PIECE_TYPES[n].map((type) => [n, type] as const)))('%i layers, %s: only its own pieces are coloured and lettered', (n, type) => {
    const { container } = render(<LetterPicture size={n} type={type} />)
    const [solid, flat] = pictures(container)
    const places = letterTable(n, type)
    const pieces = new Set(places.flatMap((place) => pieceStickers(n, place)))
    const check = (picture: SVGSVGElement, shown: number[]) => {
      const texts = [...picture.querySelectorAll('text')].map((text) => [Number(text.parentElement!.getAttribute('data-place')), text.textContent])
      const expected = places.flatMap((place, index) => (shown.includes(place) ? [[place, SPEFFZ[index]]] : []))
      expect(Object.fromEntries(texts)).toEqual(Object.fromEntries(expected))
      expect(drawn(picture)).toEqual(new Map(shown.map((place) => [place, pieces.has(place) ? faceOfIndex(n, place) : 'grey'])))
    }
    check(flat, Array.from({ length: 6 * n * n }, (_, place) => place))
    for (const view of VIEWS) {
      turnTo(view)
      check(solid, visiblePlaces(n, view))
    }
    // Selecting a letter marks its whole piece.
    for (const [index, radio] of radios().entries()) {
      fireEvent.click(radio)
      const piece = inOrder(pieceStickers(n, places[index]))
      expect(outlined(flat)).toEqual(piece)
      for (const view of VIEWS) {
        turnTo(view)
        expect(outlined(solid)).toEqual(piece.filter((place) => visiblePlaces(n, view).includes(place)))
      }
    }
    // Draws many large pictures: slow on a busy machine.
  }, 30_000)

  /** As if the picture were shown at the size of its own coordinates. */
  const tap = (picture: SVGSVGElement, [x, y]: Point) => {
    const [left, top, width, height] = picture.getAttribute('viewBox')!.split(' ').map(Number)
    picture.getBoundingClientRect = () => new DOMRect(left, top, width, height)
    fireEvent.click(picture, { clientX: x, clientY: y })
  }
  const shownFaces = (picture: SVGSVGElement) => new Set([...drawn(picture).keys()])

  test.each(([4, 5] as const).flatMap((n) => FACES.map((face) => [n, face] as const)))('%i layers: a tap on either side of a wing with its letter on %s marks it, and the cube shows the tapped side', (n, face) => {
    const { container } = render(<LetterPicture size={n} type="wing" />)
    const [solid, flat] = pictures(container)
    for (const [index, lettered] of letterTable(n, 'wing').entries()) {
      if (faceOfIndex(n, lettered) !== face) continue
      for (const place of pieceStickers(n, lettered)) {
        const view = VIEWS.find((one) => visiblePlaces(n, one).includes(place))!
        const other = SPEFFZ[(index + 12) % 24]
        const expectMarked = () => {
          expect(radios()[index], `${SPEFFZ[index]} at ${place}`).toBeChecked()
          expect(outlined(flat)).toEqual(inOrder(pieceStickers(n, lettered)))
          expect(shownFaces(solid)).toEqual(new Set(visiblePlaces(n, view)))
        }
        fireEvent.click(radios()[SPEFFZ.indexOf(other)])
        turnTo(view)
        tap(solid, stickerCentre(n, view, place))
        expectMarked()
        fireEvent.click(radios()[SPEFFZ.indexOf(other)])
        turnTo(view === 'front' ? 'back' : 'front')
        tap(flat, flatCentre(n, place))
        expectMarked()
      }
    }
  })

  test('a tap on a grey sticker picks the nearest letter in 3D, and only turns the cube on the flat one', () => {
    const { container } = render(<LetterPicture size={5} type="wing" />)
    const [solid, flat] = pictures(container)
    tap(solid, stickerCentre(5, 'front', stickerIndex(5, 'F', 1, 1)))
    expect(radios()[SPEFFZ.indexOf('L')]).toBeChecked()
    tap(flat, flatCentre(5, stickerIndex(5, 'B', 2, 2)))
    expect(shownFaces(solid)).toEqual(new Set(visiblePlaces(5, 'back')))
    expect(radios()[SPEFFZ.indexOf('L')]).toBeChecked()
  })

  test.each([
    ['edge', 3, 'I', 'Edge UF: I on the green sticker, C on the white sticker.'],
    ['corner', 3, 'C', 'Corner UFR: C on the white sticker, M on the red sticker, J on the green sticker.'],
    ['wing', 5, 'J', 'Wing FRd: J on the green sticker. The red sticker has no letter.'],
    ['xcenter', 5, 'A', 'x-center Ubl: A on the white sticker, the only one on this piece.'],
    ['tcenter', 5, 'U', '+-center Df: U on the yellow sticker, the only one on this piece.'],
  ] as const)('the text fits the piece: %s', (type, n, letter, text) => {
    render(<LetterPicture size={n} type={type} />)
    fireEvent.click(radios()[SPEFFZ.indexOf(letter)])
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: text })).toBeChecked()
  })

  test.each(['edge', 'corner'] as const)('only the flat cube, %s: a tap on any sticker of a piece marks the whole piece', (type) => {
    const { container } = render(<LetterPicture size={3} type={type} start="U" isFlat />)
    const [flat, ...others] = pictures(container)
    expect(others).toEqual([])
    expect(screen.queryByText('Show the back')).toBeNull()
    expect(flat.querySelectorAll('text')).toHaveLength(24)
    const pieceOf = (letter: string) => inOrder(pieceStickers(3, letterTable(3, type)[SPEFFZ.indexOf(letter)]))
    expect(outlined(flat)).toEqual(pieceOf('U'))
    for (const letter of SPEFFZ) {
      tap(flat, flatCentre(3, letterTable(3, type)[SPEFFZ.indexOf(letter)]))
      expect(outlined(flat)).toEqual(pieceOf(letter))
      expect(radios()[SPEFFZ.indexOf(letter)]).toBeChecked()
    }
  })

  test.each([
    // Always from the F face: its middle, a grey sticker and the gap to R, each a little towards a letter.
    ['edge', [[1, 1, 0, -6, 'I'], [1, 1, 6, 0, 'J'], [0, 0, 6, 0, 'I'], [0, 2, 0, 6, 'J'], [1, 2, 18, 0, 'J'], [1, 2, 20, 0, 'P']]],
    ['corner', [[1, 1, -6, -8, 'I'], [1, 1, 6, 8, 'K'], [0, 1, 6, 0, 'J'], [2, 1, -6, 0, 'L'], [0, 2, 18, 0, 'J'], [0, 2, 20, 0, 'M']]],
  ] as const)('only the flat cube, %s: a tap beside the letters picks the nearest one', (type, taps) => {
    const { container } = render(<LetterPicture size={3} type={type} start="U" isFlat />)
    const [flat] = pictures(container)
    for (const [row, col, right, down, letter] of taps) {
      const [x, y] = flatCentre(3, stickerIndex(3, 'F', row, col))
      tap(flat, [x + right, y + down])
      expect(radios()[SPEFFZ.indexOf(letter)], `${row} ${col} ${letter}`).toBeChecked()
      expect(outlined(flat)).toEqual(inOrder(pieceStickers(3, letterTable(3, type)[SPEFFZ.indexOf(letter)])))
    }
  })

  test('below a 3D cube, a tap on the flat one beside the letters still picks none', () => {
    const { container } = render(<LetterPicture size={3} type="edge" start="U" />)
    const [, flat] = pictures(container)
    for (const point of [flatCentre(3, stickerIndex(3, 'F', 0, 0)), [5, 5]] as const) {
      tap(flat, point)
      expect(radios()[SPEFFZ.indexOf('U')]).toBeChecked()
    }
  })

  test('with several sizes, a switch that keeps the marked piece and the side', () => {
    const { container } = render(<LetterPictures sizes={[4, 5]} type="wing" />)
    const stickers = () => container.querySelectorAll('svg[viewBox^="-3 "] [data-place]').length
    expect(screen.getByRole('radio', { name: '4x4' })).toBeChecked()
    expect(stickers()).toBe(6 * 16)
    fireEvent.click(screen.getByRole('button', { name: 'Show the back' }))
    fireEvent.click(screen.getByRole('radio', { name: /^Wing DFr/ }))
    fireEvent.click(screen.getByRole('radio', { name: '5x5' }))
    expect(stickers()).toBe(6 * 25)
    expect(screen.getByRole('radio', { name: /^Wing DFr/ })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Show the front' })).toBeInTheDocument()
  })

  test('with one size, there is no switch', () => {
    render(<LetterPictures sizes={[5]} type="tcenter" />)
    expect(screen.queryByRole('radio', { name: '5x5' })).toBeNull()
  })

  test('is in Bulgarian too', () => {
    deviceStore.set((settings) => ({ ...settings, language: 'bg' }))
    render(<LetterPicture size={5} type="wing" />)
    expect(screen.getByText('Wing UBr: A на белия стикер. На синия стикер няма буква.')).toBeInTheDocument()
  })
})
