import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { stickerOfLetter } from '../cube'
import { defaultAlg, findCaseSet } from '../methods/cases'
import { DEFAULT_USER_SETTINGS } from '../settings/schema'
import { userStore } from '../settings/store'
import { AlgPicture, AlgPictureToggle } from './AlgPicture'
import { caseSteps } from './algSteps'
import { visiblePlaces } from './projection'

afterEach(() => userStore.set(() => DEFAULT_USER_SETTINGS))

/** The text of the step that is shown. The other steps are there too, unseen, for the height. */
const shownText = () => document.querySelector('[aria-live]')

const pictureOf = (id: string, letters: string, text?: string) => {
  const set = findCaseSet(...(id.split('/') as [string, string]))!
  return caseSteps(set, letters, text ? { text, isSetup: false } : defaultAlg(set, letters))!
}

test('four still pictures on a 3x3, each with both cubes and a text for screen readers', () => {
  const { container } = render(<AlgPicture picture={pictureOf('edge/op', 'L')} />)
  expect(screen.queryByRole('button')).toBeNull()
  const figures = screen.getAllByRole('figure')
  expect(figures.map((figure) => figure.querySelectorAll('svg').length)).toEqual([2, 2, 2, 2])
  expect(figures.map((figure) => within(figure).getByRole('img').getAttribute('aria-label'))).toEqual([
    'The piece of L (FL) is at B (UR). The piece of B (UR) is at L (FL).',
    'The piece of L (FL) is at B (UR). The piece of B (UR) is at D (UL).',
    'The piece of L (FL) is at D (UL). The piece of B (UR) is solved.',
    'The piece of L (FL) is solved. The piece of B (UR) is solved.',
  ])
  expect(figures[2]).toHaveTextContent('Swap: T-perm')
  expect(figures[2]).toHaveTextContent('UBR and UFR change places too. The next swap puts them back.')
  // Only the two pieces are in colour.
  expect(container.querySelectorAll('figure:first-child svg:nth-child(1) polygon.fill-sticker-grey')).toHaveLength(27 - 3)
})

test('one step at a time for a commutator: Back and Next keep the focus, also at the ends', () => {
  render(<AlgPicture picture={pictureOf('edge/m2', 'B', "[D R2 D', M] M2")} />)
  const [back, next] = [screen.getByRole('button', { name: 'Back' }), screen.getByRole('button', { name: 'Next' })]
  expect(back).toHaveAttribute('aria-disabled', 'true')
  fireEvent.click(back)
  expect(shownText()).toHaveTextContent('Step 1 of 6')
  next.focus()
  for (let i = 0; i < 10; i++) fireEvent.click(next)
  expect(shownText()).toHaveTextContent('Step 6 of 6')
  expect(next).toHaveFocus()
  expect(next).toHaveAttribute('aria-disabled', 'true')
  fireEvent.click(back)
  expect(shownText()).toHaveTextContent('Undo B')
})

test('picture, text and buttons in this order, with unseen space for the other steps', () => {
  render(<AlgPicture picture={pictureOf('edge/m2', 'B', "[D R2 D', M] M2")} />)
  const text = shownText()!
  expect(text.compareDocumentPosition(document.querySelector('svg')!)).toBe(Node.DOCUMENT_POSITION_PRECEDING)
  expect(text.compareDocumentPosition(screen.getByRole('button', { name: 'Back' }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  const others = [...text.parentElement!.children].filter((element) => element !== text)
  expect(others.map((element) => element.firstElementChild!.textContent)).toEqual([2, 3, 4, 5, 6].map((step) => `Step ${step} of 6`))
  for (const element of others) {
    expect(element).toHaveAttribute('aria-hidden', 'true')
    expect(element).toHaveClass('invisible')
  }
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  // Still the same element, so that the new text is announced.
  expect(shownText()).toBe(text)
  expect(text).toHaveTextContent('Step 2 of 6')
})

test('fewer steps while the last one is shown', () => {
  const { rerender } = render(<AlgPicture picture={pictureOf('edge/m2', 'B', "[D R2 D', M] M2")} />)
  const next = screen.getByRole('button', { name: 'Next' })
  for (let i = 0; i < 5; i++) fireEvent.click(next)
  rerender(<AlgPicture picture={pictureOf('wing/r2', 'J')} />)
  expect(shownText()).toHaveTextContent('Step 4 of 4')
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(shownText()).toHaveTextContent('Step 3 of 4')
})

test('arrows to hidden places are only on the flat cube', () => {
  const { container } = render(<AlgPicture picture={pictureOf('edge/m2', 'B', "[D R2 D', M] M2")} />)
  const [cube, flat] = [...container.querySelectorAll('svg')].map((svg) => [...svg.querySelectorAll('[data-ends]')].map((arrow) => arrow.getAttribute('data-ends')!.split('-').map(Number)))
  expect(flat).toHaveLength(3)
  expect(cube).toEqual(flat.filter((ends) => ends.every((place) => visiblePlaces(3, 'front').includes(place))))
  expect(cube.length).toBeLessThan(3)
  expect(flat.flat()).toContain(stickerOfLetter(3, 'edge', 'U'))
})

test('the letters and the slice notation of the user', () => {
  userStore.set((settings) => ({ ...settings, letters: 'ABCDEFGHIZKLMNOPQRSTUVWX'.replace('X', 'J'), sliceStyle: '2R' }))
  render(<AlgPicture picture={pictureOf('wing/r2', 'J')} />)
  expect(shownText()).toHaveTextContent('The piece in the buffer U (DFr) belongs at Z (FRd).')
  const next = screen.getByRole('button', { name: 'Next' })
  fireEvent.click(next)
  fireEvent.click(next)
  expect(shownText()).toHaveTextContent('2R2')
  fireEvent.click(next)
  expect(shownText()).toHaveTextContent('Z (FRd) is solved. The 2R slice stays half turned until the next target.')
})

test('closed pictures open with a button', () => {
  render(<AlgPictureToggle picture={pictureOf('edge/op', 'L')} isOpen={false} />)
  expect(screen.queryByRole('figure')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Show on the cube', expanded: false }))
  expect(screen.getAllByRole('figure')).toHaveLength(4)
  expect(screen.getByRole('button', { name: 'Hide the cube', expanded: true })).toBeInTheDocument()
})
