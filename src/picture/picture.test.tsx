import { readFileSync } from 'node:fs'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import { applyMoves, letterTable, parseMoves, PIECE_TYPES, solvedCube, SPEFFZ, type CubeSize } from '../cube'
import { faceOfIndex, pieceStickers, stickerIndex } from '../cube/geometry'
import { deviceStore } from '../settings/store'
import { Cube3D, FlatCube, type StickerLook } from './CubePicture'
import { LetterPicture } from './LetterPicture'
import { flatCentre, flatPlaceAt, nearestPlace, stickerCentre, stickerCorners, visiblePlaces, type Point, type View } from './projection'

const SIZES: CubeSize[] = [3, 4, 5]
const VIEWS: View[] = ['front', 'back']
const distance = ([a, b]: Point, [c, d]: Point) => Math.hypot(a - c, b - d)

const COLOURS = { white: 'U', orange: 'L', green: 'F', red: 'R', blue: 'B', yellow: 'D' } as const
/** What is drawn at every place: the face its colour belongs to, or "grey". */
const drawn = (container: HTMLElement) =>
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
      for (const place of visible) expect(nearestPlace(n, view, visible, stickerCentre(n, view, place))).toBe(place)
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
  const css = readFileSync('src/index.css', 'utf8')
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
  const outlined = (container: HTMLElement) => {
    const flat = [...container.querySelectorAll('svg')].at(-1)!
    return [...flat.querySelectorAll('.stroke-accent')].map((shape) => Number(shape.parentElement!.getAttribute('data-place')))
  }

  test.each(SIZES.flatMap((n) => PIECE_TYPES[n].map((type) => [n, type] as const)))('%i layers, %s: only its own pieces are coloured and lettered', (n, type) => {
    const { container } = render(<LetterPicture size={n} type={type} />)
    const flat = [...container.querySelectorAll('svg')].at(-1)!
    const places = letterTable(n, type)
    const texts = [...flat.querySelectorAll('text')].map((text) => [Number(text.parentElement!.getAttribute('data-place')), text.textContent])
    expect(Object.fromEntries(texts)).toEqual(Object.fromEntries(places.map((place, index) => [place, SPEFFZ[index]])))
    const coloured = [...drawn(flat as unknown as HTMLElement)].flatMap(([place, colour]) => (colour === 'grey' ? [] : [place]))
    expect(coloured).toEqual([...new Set(places.flatMap((place) => pieceStickers(n, place)))].sort((a, b) => a - b))
    // Selecting a letter marks its whole piece.
    for (const [index, radio] of screen.getAllByRole('radio').entries()) {
      fireEvent.click(radio)
      expect(outlined(container)).toEqual([...pieceStickers(n, places[index])].sort((a, b) => a - b))
    }
  })

  test.each([
    ['edge', 3, 'I', 'Edge UF: I on the green sticker, C on the white sticker.'],
    ['corner', 3, 'C', 'Corner UFR: C on the white sticker, M on the red sticker, J on the green sticker.'],
    ['wing', 5, 'J', 'Wing FRd: J on the green sticker. The red sticker has no letter.'],
    ['xcenter', 5, 'A', 'x-center Ubl: A on the white sticker, the only one on this piece.'],
    ['tcenter', 5, 'U', '+-center Df: U on the yellow sticker, the only one on this piece.'],
  ] as const)('the text fits the piece: %s', (type, n, letter, text) => {
    render(<LetterPicture size={n} type={type} />)
    fireEvent.click(screen.getAllByRole('radio')[SPEFFZ.indexOf(letter)])
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: text })).toBeChecked()
  })

  test('is in Bulgarian too', () => {
    deviceStore.set((settings) => ({ ...settings, language: 'bg' }))
    render(<LetterPicture size={5} type="wing" />)
    expect(screen.getByText('Wing UBr: A на белия стикер. На синия стикер няма буква.')).toBeInTheDocument()
  })
})
