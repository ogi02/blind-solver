import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { applyMoves, parseMoves, solvedCube, stickerOfLetter, type CubeSize, type MethodId, type PieceType } from '../cube'
import { traceCenters } from '../methods/u2Trace'
import { DEFAULT_USER_SETTINGS } from '../settings/schema'
import { userStore } from '../settings/store'
import { MemoPicture } from './MemoPicture'

afterEach(() => userStore.set(() => DEFAULT_USER_SETTINGS))

const show = (n: CubeSize, scramble: string, type: PieceType, method: MethodId, memo: string) => {
  const state = applyMoves(solvedCube(n), parseMoves(scramble, n))
  const { container } = render(<MemoPicture state={state} type={type} method={method} memo={memo} />)
  const at = (letter: string) => container.querySelector(`[data-place="${stickerOfLetter(n, type, letter)}"]`)!
  const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  return {
    next,
    /** On by so many steps, counting the one shown. */
    goOn: (steps: number) => { for (let i = 1; i < steps; i++) next() },
    text: () => container.querySelector('[aria-live]')!.textContent,
    letters: () => [...container.querySelectorAll('svg text')].map((text) => text.textContent).sort().join(''),
    outlined: () => container.querySelectorAll('.stroke-accent[width]').length,
    arrows: () => container.querySelectorAll('[data-ends]').length,
    inColour: () => container.querySelectorAll('rect[width="26"]:not(.fill-sticker-grey)').length,
    colourAt: (letter: string) => /fill-sticker-(\w+)/.exec(at(letter).firstElementChild!.getAttribute('class')!)![1],
  }
}

const OP = "R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U"

test('a step names the colours and the place, marks both, and adds the letter', () => {
  const picture = show(3, OP, 'edge', 'op', 'DPSHKILNXQ')
  expect(picture.text()).toBe('Step 1 of 11Memo: DStart at the buffer. At B (UR) you see white, with orange on the other side. This sticker belongs at D (UL).')
  expect(picture.letters()).toBe('BD')
  expect(picture.outlined()).toBe(2)
  expect(picture.arrows()).toBe(1)
  // Six middles and the piece.
  expect(picture.inColour()).toBe(8)
  picture.goOn(3)
  expect(picture.text()).toBe('Step 3 of 11Memo: DP SAt P (RF) you see blue, with yellow on the other side. This sticker belongs at S (BD).')
  picture.goOn(9)
  expect(picture.text()).toContain('Memo: DP SH KI LN XQ')
  expect(picture.text()).toContain('This is the piece of the buffer, so the cycle is complete. It adds no letter. The memo is complete.')
})

test('a new cycle has no arrow, and a twisted corner ends on another of its stickers', () => {
  const picture = show(3, "F' D B' L2 U2 D2 R F L F' U' B' U2 F2 B' L B' D2 R' F2 R2 U", 'corner', '3style', 'L APQWE DI')
  picture.next()
  // The buffer piece turns up on another sticker than the one of the buffer.
  expect(picture.text()).toContain('This sticker belongs at M (RUF). That is a sticker of the buffer too, so the cycle is complete. It adds no letter.')
  expect(picture.letters()).toBe('LM')
  picture.next()
  expect(picture.text()).toContain('Some pieces are still wrong. Choose an unsolved place and start a new cycle there: A (UBL).')
  expect(picture.arrows()).toBe(0)
  expect(picture.letters()).toBe('A')
  picture.goOn(5)
  expect(picture.text()).toContain('The cycle began on another sticker of that piece, A (UBL), so it is complete.')
  picture.next()
  expect(picture.text()).toContain('UFL is in its place, but twisted. Start a new cycle at any of its stickers, here D (UFL).')
  picture.next()
  expect(picture.text()).toContain('A twisted corner is a cycle of two letters. The memo is complete.')
})

test('centers say why it is that place, and show what is done', () => {
  const picture = show(4, "r' b' r", 'xcenter', 'u2', 'EXNHKOTH')
  picture.goOn(4)
  expect(picture.text()).toContain('At N (Rub) you see white. Already this colour, or in the memo: B, C, D. No other place needs it')
  expect(picture.letters()).toBe('ABCDN')
  // The place in the memo has another piece now.
  expect(picture.colourAt('E')).toBe('grey')
  expect(picture.colourAt('N')).toBe('white')
  picture.next()
  expect(picture.text()).toContain('Start a new cycle at the first of them: H (Ldb). The piece in the buffer goes there for now.')
  expect(picture.arrows()).toBe(0)
  picture.goOn(5)
  expect(picture.text()).toContain('The first place that still needs it is H (Ldb). The cycle began there, so it is complete. The memo is complete.')
})

test('an added closing letter has a text of its own', () => {
  const scramble = "r U2 f' D l2"
  const memo = traceCenters(applyMoves(solvedCube(4), parseMoves(scramble, 4)), 'xcenter')
  const picture = show(4, scramble, 'xcenter', 'u2', memo)
  picture.goOn(40)
  expect(picture.text()).toContain('The number of letters is odd. Add C (Ufr), so that the last letter has a pair. The memo is complete.')
  expect(picture.arrows()).toBe(0)
})

test('the letters of the user', () => {
  userStore.set((settings) => ({ ...settings, letters: 'ABCZEFGHIJKLMNOPQRSTUVWX' }))
  const picture = show(3, OP, 'edge', 'op', 'DPSHKILNXQ')
  expect(picture.text()).toContain('Memo: Z')
  expect(picture.text()).toContain('belongs at Z (UL)')
  expect(picture.letters()).toBe('BZ')
})

test('the adjusted memo comes with the full memo at the last step, if the setting is on', () => {
  const scramble = "D2 U R D F' R2 D R B' F R B2 L2 F2 R' D B2 D'"
  for (const showAdjustedLetters of [true, false]) {
    userStore.set((settings) => ({ ...settings, showAdjustedLetters }))
    const picture = show(3, scramble, 'edge', 'm2', 'BPGIFVSREN')
    for (let step = 1; step < 11; step++) {
      expect(picture.text()).toContain(`Step ${step} of 11`)
      expect(picture.text()).not.toContain('as you solve them')
      picture.next()
    }
    expect(picture.text()).toContain('Memo: BP GI FV SR EN')
    if (showAdjustedLetters) expect(picture.text()).toContain('Edges, as you solve themBP GS FV SR EN')
    else expect(picture.text()).not.toContain('as you solve them')
    cleanup()
  }
})
