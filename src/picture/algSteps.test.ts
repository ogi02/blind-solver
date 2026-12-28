// @vitest-environment node
import { beforeAll, describe, expect, test } from 'vitest'
import { applyMoves, letterOfSticker, methodOf, parseMoves, solvedCube, stickerOfLetter, type CubeState } from '../cube'
import { pieceStickers } from '../cube/geometry'
import { blockPicture, firstPicture, getLesson, type Block } from '../learn/lesson'
import { checkAlg, defaultAlg, findCaseSet, loadAllCaseSets, wholeAlg, type CaseAlg, type CaseSet } from '../methods/cases'
import { caseSteps, loneAlgSteps, type AlgPicture } from './algSteps'

beforeAll(loadAllCaseSets)

const IDS = ['edge/op', 'corner/op', 'edge/m2', 'corner/orozco', 'edge/3style', 'corner/3style', 'xcenter/u2', 'tcenter/u2', 'wing/r2']
const setOf = (id: string) => findCaseSet(...(id.split('/') as [string, string]))!
const flatten = (blocks: Block[]): Block[] =>
  blocks.flatMap((block) => (block.kind === 'choice' ? [...flatten(block.basic), ...flatten(block.advanced)] : [block]))
const chaptersOf = (id: string) => {
  const { chapters, tips } = getLesson(id, 'en')!
  return [...chapters, ...tips]
}
const stickers = (state: CubeState) => [...state.stickers].join()
const isHome = (state: CubeState, home: number) => pieceStickers(state.n, home).every((sticker) => state.stickers[sticker] === sticker)
const letter = (picture: AlgPicture, place: number) => letterOfSticker(picture.size, place)!.letter
const arrowsOf = (picture: AlgPicture) =>
  picture.steps.flatMap(({ arrows }) => arrows.map(({ from, to, both }) => `${letter(picture, from)}${both ? '-' : '>'}${letter(picture, to)}`)).join(' ')
const marksOf = (picture: AlgPicture) => picture.steps.flatMap(({ marks }) => marks.map(({ place, turn }) => `${letter(picture, place)} ${turn}`)).join(' ')

/** What must be true of every picture: each step is what its moves do, and all of them together are the whole alg. */
function expectRight(picture: AlgPicture, moves: ReturnType<typeof parseMoves>, name: string) {
  const { size, steps, followed, lettered } = picture
  const [first, last] = [steps[0].state, steps.at(-1)!.state]
  steps.slice(1).forEach((step, index) =>
    expect(stickers(step.state), `${name} ${step.kind}`).toBe(stickers(applyMoves(steps[index].state, parseMoves(step.moves, size)))),
  )
  expect(stickers(last), name).toBe(stickers(applyMoves(first, moves)))
  expect(followed.some((home) => !isHome(first, home)), name).toBe(true)
  for (const { state, arrows } of steps) {
    // Everything that a text or an arrow names has a letter, and every followed piece is in colour.
    for (const { from, to } of arrows) expect(lettered.has(from) && lettered.has(to), name).toBe(true)
    for (const home of followed) {
      const place = state.stickers.indexOf(home)
      expect(letterOfSticker(size, place), name).not.toBeNull()
      expect(picture.isColoured(place, home), name).toBe(true)
    }
  }
}

function expectCase(set: CaseSet, letters: string, alg: CaseAlg) {
  const name = `${set.id}/${letters}: ${alg.text}`
  const picture = caseSteps(set, letters, alg)!
  expectRight(picture, wholeAlg(set, alg), name)
  const [first, last] = [picture.steps[0].state, picture.steps.at(-1)!.state]
  const [buffer, target] = [methodOf(set.type, set.method).buffer, letters[0]].map((one) => stickerOfLetter(set.size, set.type, one))
  // The piece in the buffer is the one that belongs at the target, or turned in its place.
  const isTurned = picture.steps.some(({ marks }) => marks.length > 0)
  if (isTurned) expect(pieceStickers(set.size, buffer), name).toContain(first.stickers[buffer])
  else expect(first.stickers[buffer], name).toBe(target)
  expect(picture.outlined.has(first.stickers[buffer]), name).toBe(true)
  if (set.swap && !set.swap.isInterchange) {
    // Whatever the target, the same is left: the pieces that the next swap puts back.
    const { helper } = methodOf(set.type, set.method)
    const expected = wholeAlg(set, { text: set.swap.alg, isSetup: false })
    const bare = applyMoves(solvedCube(set.size), expected).stickers.slice()
    const [a, b] = [buffer, stickerOfLetter(set.size, set.type, helper!)].map((place) => pieceStickers(set.size, place))
    for (const sticker of [...a, ...b]) bare[sticker] = sticker
    expect([...last.stickers].join(), name).toBe([...bare].join())
  } else {
    expect(stickers(last), name).toBe(stickers(solvedCube(set.size)))
  }
  for (const [index, { captions, kind }] of picture.steps.entries()) {
    const swap = captions.find(({ text }) => text === 'swap')
    if (kind !== 'swap' || swap?.text !== 'swap') continue
    const [before, after] = [picture.steps[index - 1].state.stickers, picture.steps[index].state.stickers]
    const [one, other] = swap.at
    expect([after[one], after[other]], name).toEqual([before[other], before[one]])
  }
  return picture
}

describe.each(IDS)('%s', (id) => {
  test('every alg of the app', () => {
    const set = setOf(id)
    const kinds: Record<string, string> = {}
    for (const letters of Object.keys(set.cases)) {
      const alg = defaultAlg(set, letters)
      if (id === 'corner/orozco' && letters === 'B') expect(caseSteps(set, letters, alg)).toBeNull()
      else {
        const { kind } = expectCase(set, letters, alg)
        kinds[kind] = (kinds[kind] ?? '') + letters
      }
    }
    const { commutator = '', whole = '', setup = '' } = kinds
    const expected: Record<string, [string, string]> = {
      'edge/op': ['', 'D'],
      'corner/op': ['', 'V'],
      'edge/m2': ['', 'ACISW'],
      'corner/orozco': ['GHKLNOPQSTUVWX', 'ADEFIR'],
      'xcenter/u2': ['BD', 'C'],
      'tcenter/u2': ['AC', 'B'],
      'wing/r2': ['IS', 'A'],
    }
    if (set.byPair) expect(whole + setup).toBe('')
    else {
      expect([commutator, whole]).toEqual(expected[id])
      if (id === 'corner/orozco') expect(setup).toBe('')
    }
  })

  test('every alg of a target in the lesson', () => {
    const set = setOf(id)
    for (const block of chaptersOf(id).flatMap(({ blocks }) => flatten(blocks))) {
      if (block.kind !== 'case') continue
      const text = block.setup ? `[${block.setup}: ${block.alg}]` : block.alg
      const { kind } = expectCase(set, block.letter, { text, isSetup: false })
      expect(kind, text).toBe(/\[[^:]*,/.test(text) ? 'commutator' : block.setup ? 'setup' : 'whole')
    }
  })

  test('every alg that stands alone in the lesson', () => {
    const set = setOf(id)
    for (const block of chaptersOf(id).flatMap(({ blocks }) => flatten(blocks))) {
      if (block.kind !== 'text' || block.spans.length !== 1 || block.spans[0].kind !== 'alg') continue
      const { text } = block.spans[0]
      const picture = blockPicture(set, block)
      expect(picture?.kind, text).toBe('whole')
      expectRight(picture!, parseMoves(text, set.size), text)
      expect(picture!.followed.every((home) => isHome(picture!.steps[1].state, home)), text).toBe(true)
    }
  })

  test('the parity alg', () => {
    const set = setOf(id)
    if (set.parity) expectRight(loneAlgSteps(set, set.parity)!, parseMoves(set.parity, set.size), id)
  })
})

describe('arrows and marks', () => {
  const ofCase = (id: string, letters: string) => caseSteps(setOf(id), letters, defaultAlg(setOf(id), letters))!
  const ofAlg = (id: string, alg: string) => loneAlgSteps(setOf(id), alg)!

  test('a commutator shows the way of its three pieces', () => {
    expect(arrowsOf(ofCase('edge/3style', 'BF'))).toBe('C>B B>F F>C')
    expect(arrowsOf(ofCase('corner/orozco', 'O'))).toBe('C>O O>B B>C')
    expect(arrowsOf(ofCase('wing/r2', 'I'))).toBe('U>I I>A A>U')
    for (const pair of Object.keys(setOf('edge/3style').cases)) {
      const picture = ofCase('edge/3style', pair)
      if (arrowsOf(picture)) expect(arrowsOf(picture)).toBe(`C>${pair[0]} ${pair[0]}>${pair[1]} ${pair[1]}>C`)
      else expect(marksOf(picture)).toBe(`C flip ${pair[0]} flip`)
    }
  })

  test('with other moves around it, they are where the commutator starts', () => {
    const { steps } = ofCase('wing/r2', 'S')
    expect(steps.map(({ kind, moves }) => `${kind} ${moves}`.trim())).toEqual(
      ['start', 'extra r2', 'setup F', "a R U R'", 'b d', "undoA R U' R'", "undoB d'", "undoSetup F'"],
    )
    expect(steps.map(({ arrows }) => arrows.length)).toEqual([0, 3, 0, 0, 0, 0, 0, 0])
  })

  test('parity algs', () => {
    expect(arrowsOf(ofAlg('edge/op', setOf('edge/op').parity!))).toBe('A-D B-C')
    expect(arrowsOf(ofAlg('edge/3style', setOf('edge/3style').parity!))).toBe('B-C B-C')
    expect(arrowsOf(ofAlg('edge/m2', setOf('edge/m2').parity!))).toBe('A-D C-W')
    expect(arrowsOf(ofAlg('wing/r2', setOf('wing/r2').parity!))).toBe('I-S')
  })

  test('a whole pair of centers: its cycle, and no text about the centers of a slice', () => {
    const picture = ofAlg('xcenter/u2', "U r u r' U r u' r' U2")
    expect(arrowsOf(picture)).toBe('A>E E>B B>A')
    expect(picture.steps[0].captions.map(({ text }) => text)).toEqual(['cycle'])
    expect(ofAlg('edge/m2', setOf('edge/m2').parity!).steps[0].captions.map(({ text }) => text)).toContain('centers')
  })

  test('flips and twists', () => {
    expect(marksOf(ofAlg('edge/op', "M' U M' U M' U2 M U M U M U2"))).toBe('A flip C flip')
    expect(marksOf(ofAlg('corner/op', "R' D R D' R' D R U' R' D' R D R' D' R U"))).toBe('D ccw C cw')
  })

  test('the swap alg alone is shown with the helper, and an alg that moves many pieces not at all', () => {
    expect(['edge/op', 'corner/op', 'edge/m2', 'wing/r2', 'xcenter/u2', 'tcenter/u2'].map((id) => arrowsOf(ofAlg(id, setOf(id).swap!.alg)))).toEqual(
      ['B-D', 'E-V', 'U-A', 'U-A', 'A-C', 'D-B'],
    )
    expect(loneAlgSteps(setOf('edge/op'), "R U R'")).toBeNull()
  })
})

test('own algs, however they are written', () => {
  const kindOf = (id: string, letters: string, text: string) => {
    const checked = checkAlg(setOf(id), letters, text)
    if (!('alg' in checked)) throw new Error(`${text} does not solve ${letters}`)
    return expectCase(setOf(id), letters, checked.alg).kind
  }
  expect(kindOf('edge/op', 'C', "R U R' F' R U R' U' R' F R2 U' R' U'")).toBe('whole')
  expect(kindOf('edge/op', 'L', "D D' L'")).toBe('setup')
  // Only a setup with a real swap inside is shown as one.
  expect(kindOf('edge/op', 'I', "[M': R' U2 R U R' U2 L U' R U L']")).toBe('setup')
  expect(kindOf('edge/m2', 'C', "[U2: M' U2 M' U2]")).toBe('whole')
  // The cube is held differently in between.
  expect(kindOf('edge/m2', 'M', "x' U' R U")).toBe('setup')
  expect(kindOf('corner/orozco', 'V', "[D' x': [R U R', D2]]")).toBe('commutator')
  expect(kindOf('edge/3style', 'BF', "U' R' E R U R' E' R")).toBe('whole')
  expect(kindOf('edge/3style', 'BF', "([U', R' E R])")).toBe('commutator')
  expect(kindOf('edge/3style', 'FB', "[U', R' E R]2")).toBe('whole')
})

test('the first picture of a chapter is the one that is open', () => {
  const { blocks } = chaptersOf('edge/m2').find(({ id }) => id === 'slice')!
  expect(firstPicture(setOf('edge/m2'), blocks)).toMatchObject({ kind: 'case', letter: 'C' })
  const parity = chaptersOf('edge/op').find(({ id }) => id === 'parity')!
  expect(firstPicture(setOf('edge/op'), parity.blocks)?.kind).toBe('text')
  expect(firstPicture(setOf('edge/op'), chaptersOf('edge/op').find(({ id }) => id === 'letters')!.blocks)).toBeUndefined()
})
