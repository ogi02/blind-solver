import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, test } from 'vitest'
import { applyMoves, parseMoves, solvedCube, stickerOfLetter } from '../cube'
import { faceOfIndex, FACES, pieceStickers, type Face } from '../cube/geometry'
import { capitalized, colourWord, type ColourForm } from '../i18n/colourWords'
import { Blocks } from '../learn/Blocks'
import { getLesson, type Block, type Span } from '../learn/lesson'
import { HoldCube } from '../settings/HoldCube'
import { COLOURS, DEFAULT_USER_SETTINGS, frontColours, type Colour } from '../settings/schema'
import { deviceStore, userStore } from '../settings/store'
import { faceColours } from './colours'
import { FlatCube } from './CubePicture'
import { LetterPicture } from './LetterPicture'
import { MemoPicture } from './MemoPicture'

afterEach(() => {
  userStore.set(() => DEFAULT_USER_SETTINGS)
  deviceStore.set((settings) => ({ ...settings, language: 'en' }))
})

const ORIENTATIONS = COLOURS.flatMap((top) => frontColours(top).map((front) => ({ top, front })))
const LANGUAGES = ['en', 'bg'] as const

test('the 24 orientations are those that turning a cube with white on top and green in front gives', () => {
  const standard = faceColours({ top: 'white', front: 'green' })
  expect(standard).toEqual({ U: 'white', L: 'orange', F: 'green', R: 'red', B: 'blue', D: 'yellow' })
  const seen = new Set<string>()
  for (const tilt of ['', 'x', 'x2', "x'", 'z', "z'"]) {
    for (const spin of ['', 'y', 'y2', "y'"]) {
      const { stickers } = applyMoves(solvedCube(3), parseMoves(`${tilt} ${spin}`.trim(), 3))
      const held = Object.fromEntries(FACES.map((face, index) => [face, standard[faceOfIndex(3, stickers[index * 9 + 4])]])) as Record<Face, Colour>
      expect(faceColours({ top: held.U, front: held.F }), `${tilt} ${spin}`).toEqual(held)
      seen.add(`${held.U} ${held.F}`)
    }
  }
  expect([...seen].sort()).toEqual(ORIENTATIONS.map(({ top, front }) => `${top} ${front}`).sort())
})

/** The colour that a picture shows at a place. */
const drawnAt = (container: Element, place: number) =>
  /fill-sticker-(\w+)/.exec(container.querySelector(`[data-place="${place}"]`)!.firstElementChild!.getAttribute('class')!)![1] as Colour

/** Every paragraph and list item of the lessons that names a colour. */
const coloured = (language: string) => {
  const names = [...new Set(Object.keys(import.meta.glob('../learn/content/*.md')).map((file) => /([\w-]+)\.\w+\.md$/.exec(file)![1].replace('-', '/')))]
  const inside = (block: Block): Block[] => {
    if (block.kind === 'choice') return [...block.basic, ...block.advanced].flatMap(inside)
    if (block.kind === 'stages' || block.kind === 'failures') return block.items.flatMap(({ blocks }) => blocks.flatMap(inside))
    return [block]
  }
  const spans = names.flatMap((name) => {
    const { all, tips } = getLesson(name, language)!
    return [...all, ...tips].flatMap(({ blocks }) => blocks.flatMap(inside)).flatMap((block): Span[][] => {
      if (block.kind === 'list') return block.items
      if (block.kind === 'table') return block.rows.map((row) => row.spans)
      if (block.kind === 'moves') return block.moves.map((move) => move.spans)
      return 'spans' in block ? [block.spans] : []
    })
  })
  return spans.filter((line) => line.some(({ kind }) => kind === 'colour'))
}

describe.each(LANGUAGES)('%s', (language) => {
  test.each(ORIENTATIONS)('$top on top and $front in front: the texts name the colours of the pictures', ({ top, front }) => {
    deviceStore.set((settings) => ({ ...settings, language }))
    userStore.set((settings) => ({ ...settings, orientation: { top, front } }))
    const word = (colour: Colour, form?: ColourForm) => colourWord(language, colour, form)

    const { container: cube } = render(<FlatCube state={solvedCube(3)} />)
    const drawn = Object.fromEntries(FACES.map((face, index) => [face, drawnAt(cube, index * 9 + 4)])) as Record<Face, Colour>
    expect([drawn.U, drawn.F]).toEqual([top, front])

    const lines = coloured(language)
    expect(lines.length).toBeGreaterThan(15)
    const { container: lesson } = render(<Blocks blocks={lines.map((spans) => ({ kind: 'text', spans }))} type="edge" />)
    const expected = lines.map((spans) =>
      spans
        .map((span) => {
          if (span.kind !== 'colour') return 'text' in span ? span.text : span.letters
          return span.isCapital ? capitalized(word(drawn[span.face], span.form)) : word(drawn[span.face], span.form)
        })
        .join(''),
    )
    expect([...lesson.querySelectorAll('p')].map((line) => line.textContent)).toEqual(expected)

    const { container: hold } = render(<HoldCube />, { wrapper: MemoryRouter })
    expect(hold.querySelector('p')).toHaveTextContent(
      language === 'en' ? `Hold the cube with ${drawn.U} on top and ${drawn.F} in front.` : `Дръж куба ${word(drawn.U, 'with')} отгоре и ${word(drawn.F)} отпред.`,
    )

    cleanup()
    const { container: letters } = render(<LetterPicture size={3} type="corner" start="C" />)
    const sides = pieceStickers(3, stickerOfLetter(3, 'corner', 'C')).map((place) => word(drawnAt(letters, place), 'theMasculine'))
    expect(sides).toHaveLength(3)
    const label = screen.getByRole('radio', { checked: true }).getAttribute('aria-label')!
    for (const side of sides) expect(label).toContain(language === 'en' ? `the ${side} sticker` : `${side} стикер`)
    // The list of every letter as text.
    expect([...letters.querySelectorAll('dt')].map((term) => term.textContent)).toEqual(FACES.map((face) => `${face} · ${capitalized(word(drawn[face]))}`))

    cleanup()
    const state = applyMoves(solvedCube(3), parseMoves("R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U", 3))
    const { container: memo } = render(<MemoPicture state={state} type="edge" method="op" memo="DPSHKILNXQ" />)
    const [colour, other] = pieceStickers(3, stickerOfLetter(3, 'edge', 'B')).map((place) => word(drawnAt(memo, place)))
    expect(memo.querySelector('[aria-live]')).toHaveTextContent(language === 'en' ? `you see ${colour}, with ${other} on` : `виждаш ${colour}, а от другата страна – ${other}.`)
  })
})
