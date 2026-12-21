// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { applyMoves, invert, isSolved, letterAt, parseMoves, pieceStatus, solvedCube, stickerName, type PieceType } from '../cube'
import { checkAlg, defaultAlg, findCaseSet, wholeAlg } from '../methods/cases'
import { OP_PARITY } from '../methods/op'
import { getLesson, type Block, type Chapter, type Span } from './lesson'

const files = Object.keys(import.meta.glob('./content/*.md'))
const names = [...new Set(files.map((file) => file.replace(/^.*\/|\.(en|bg)\.md$/g, '').replace('-', '/')))]
const chaptersOf = (name: string, language: string): Chapter[] => {
  const { chapters, tips } = getLesson(name, language)!
  return [...chapters, ...tips]
}
const flatten = (blocks: Block[]): Block[] =>
  blocks.flatMap((block) => (block.kind === 'choice' ? [block, ...flatten(block.basic), ...flatten(block.advanced)] : [block]))
const spansOf = (block: Block): Span[] => {
  if (block.kind === 'list') return block.items.flat()
  if (block.kind === 'table') return block.rows.flatMap(({ spans }) => spans)
  return 'spans' in block ? block.spans : []
}

/** Everything that must not depend on the language. */
const skeleton = (chapters: Chapter[]) =>
  chapters.map(({ id, blocks }) => ({
    id,
    blocks: flatten(blocks).map((block) => ({
      ...block,
      spans: undefined,
      rows: block.kind === 'table' ? block.rows.map(({ term }) => term) : undefined,
      items: block.kind === 'list' ? block.items.length : undefined,
      basic: undefined,
      advanced: undefined,
      facts: spansOf(block)
        .flatMap((span) => (span.kind === 'alg' ? [span.text] : span.kind === 'letters' ? [`${span.type}:${span.letters}`] : []))
        .sort(),
    })),
  }))

const solveMemo = (type: PieceType, memo: string) => {
  const set = findCaseSet(type, 'op')!
  return [...memo.replaceAll(' ', '')].flatMap((letter) => wholeAlg(set, defaultAlg(set, letter)))
}

describe.each(names)('%s', (name) => {
  test('says the same in both languages', () => {
    expect(skeleton(chaptersOf(name, 'bg'))).toEqual(skeleton(chaptersOf(name, 'en')))
  })

  const blocks = chaptersOf(name, 'en').flatMap((chapter) => flatten(chapter.blocks))
  test('every alg can be read', () => {
    for (const span of blocks.flatMap(spansOf)) if (span.kind === 'alg') expect(() => parseMoves(span.text, 3), span.text).not.toThrow()
  })

  test('every alg for a target works', () => {
    for (const block of blocks) {
      if (block.kind !== 'case') continue
      const set = findCaseSet(...(name.split('/') as [string, string]))!
      const checked = checkAlg(set, block.letter, block.setup ? `[${block.setup}: ${block.alg}]` : block.alg)
      expect(checked, block.letter).toMatchObject({ alg: { isSetup: false } })
    }
  })

  test('every example ends with a solved cube', () => {
    for (const block of blocks) {
      if (block.kind !== 'solve') continue
      const moves = [
        ...parseMoves(block.scramble, 3),
        ...solveMemo('edge', block.edges),
        ...(block.parity ? parseMoves(OP_PARITY, 3) : []),
        ...solveMemo('corner', block.corners),
      ]
      expect(isSolved(applyMoves(solvedCube(3), moves)), block.scramble).toBe(true)
    }
  })
})

const algsIn = (name: string, chapter: string) =>
  flatten(chaptersOf(name, 'en').find(({ id }) => id === chapter)!.blocks)
    .flatMap(spansOf)
    .flatMap((span) => (span.kind === 'alg' ? [parseMoves(span.text, 3)] : []))

test('the parity alg belongs between the edges and the corners, not at the end', () => {
  const blocks = flatten(chaptersOf('edge/op', 'en').find(({ id }) => id === 'parity')!.blocks)
  const example = blocks.find((block) => block.kind === 'solve' && block.parity !== '')
  if (example?.kind !== 'solve') throw new Error('No example with the parity alg')
  const scrambled = applyMoves(solvedCube(3), parseMoves(example.scramble, 3))
  const [edges, corners] = [solveMemo('edge', example.edges), solveMemo('corner', example.corners)]
  const parity = parseMoves(OP_PARITY, 3)
  expect(isSolved(applyMoves(scrambled, [...edges, ...parity, ...corners]))).toBe(true)
  expect(isSolved(applyMoves(scrambled, [...edges, ...corners, ...parity]))).toBe(false)
})

test('the flip and twist algs do what the tips say', () => {
  const [flip] = algsIn('edge/op', 'tip-flips')
  const flipped = applyMoves(solvedCube(3), flip)
  expect(['C', 'A'].map((letter) => pieceStatus(flipped, 'edge', letter))).toEqual(['flipped', 'flipped'])
  const [twist, other] = algsIn('corner/op', 'tip-twists')
  const twisted = applyMoves(solvedCube(3), twist)
  expect(['C', 'D'].map((letter) => pieceStatus(twisted, 'corner', letter))).toEqual(['twisted-cw', 'twisted-ccw'])
  expect(isSolved(applyMoves(twisted, other))).toBe(true)
  expect(isSolved(applyMoves(applyMoves(solvedCube(3), twist), invert(twist)))).toBe(true)
  // Nothing else moves.
  for (const letter of 'BDEFGHJKLMNOP') expect(letterAt(flipped, 'edge', letter)).toBe(letter)
  expect(isSolved(flipped, 'corner')).toBe(true)
  expect(isSolved(twisted, 'edge')).toBe(true)
  for (const letter of 'ABGHKLOPQST') expect(letterAt(twisted, 'corner', letter)).toBe(letter)
})

test('the examples are traced as the lessons explain', () => {
  const scramble = "R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U"
  const state = applyMoves(solvedCube(3), parseMoves(scramble, 3))
  const trace = (type: PieceType, buffer: string) => {
    let memo = ''
    let letter = letterAt(state, type, buffer)
    const piece = (l: string) => [...stickerName(3, type, l)].sort().join()
    while (piece(letter) !== piece(buffer)) {
      memo += letter
      letter = letterAt(state, type, letter)
    }
    return memo
  }
  expect(trace('edge', 'B')).toBe('DPSHKILNXQ')
  expect(trace('corner', 'A')).toBe('DPHGMB')
})
