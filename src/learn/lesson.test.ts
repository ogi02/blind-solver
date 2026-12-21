// @vitest-environment node
import { describe, expect, test } from 'vitest'
import { applyMoves, invert, isSolved, letterAt, parseMoves, permutesExactly, pieceStatus, solvedCube, stickerName, type Cycle, type Move, type PieceType } from '../cube'
import { checkAlg, defaultAlg, findCaseSet, letterToSolve, wholeAlg } from '../methods/cases'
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

const solveMemo = (type: PieceType, memo: string, method = 'op') => {
  const set = findCaseSet(type, method)!
  return [...memo.replaceAll(' ', '')].flatMap((letter, index) => wholeAlg(set, defaultAlg(set, letterToSolve(set, letter, index))))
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
    const [type, method] = name.split('/')
    const edgeMethod = type === 'edge' ? method : 'op'
    for (const block of blocks) {
      if (block.kind !== 'solve') continue
      const moves = [
        ...parseMoves(block.scramble, 3),
        ...solveMemo('edge', block.edges, edgeMethod),
        ...(block.parity ? parseMoves(findCaseSet('edge', edgeMethod)!.parity!, 3) : []),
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

describe('the M2 lesson', () => {
  const m2 = findCaseSet('edge', 'm2')!
  const edge = (letters: string): Cycle => ({ type: 'edge', letters: [...letters] })
  const corner = (letters: string): Cycle => ({ type: 'corner', letters: [...letters] })
  const does = (moves: Move[], ...cycles: Cycle[]) => permutesExactly(3, moves, cycles)

  test('the examples are traced as it explains', () => {
    const blocks = chaptersOf('edge/m2', 'en').flatMap((chapter) => flatten(chapter.blocks))
    const solves = blocks.flatMap((block) => (block.kind === 'solve' ? [block] : []))
    // The last one is the advanced way for parity. Every letter is where the piece at the letter before it belongs.
    const broken = solves.map(({ scramble, edges }, number) => {
      const state = applyMoves(solvedCube(3), parseMoves(scramble, 3))
      const seen = (letter: string) => {
        const home = letterAt(state, 'edge', letter)
        return number === 3 ? (({ A: 'D', D: 'A', Q: 'E', E: 'Q' }) as Record<string, string>)[home] ?? home : home
      }
      return edges.split(' ').flatMap((cycle, index) =>
        [...cycle].filter((letter, at) => (at > 0 || index === 0) && seen(at > 0 ? cycle[at - 1] : 'U') !== letter),
      )
    })
    expect(broken).toEqual([[], [], [], []])
    expect(solves.map(({ edges }) => edges)).toEqual(['BPGIFVSREN', 'GIRVN ASMLEJA', 'GOQEJSLHINB', 'GOEJSLHINB'])
    // The adjusted letters that the text names.
    expect([...'GISR'].map((letter, index) => letterToSolve(m2, letter, index)).join('')).toBe('GSSR')
  })

  test('one forgotten swap in an example leaves exactly three wrong edges', () => {
    const blocks = chaptersOf('edge/m2', 'en').flatMap((chapter) => flatten(chapter.blocks))
    const wrong = blocks.flatMap((block) => {
      if (block.kind !== 'solve') return []
      const memo = [...block.edges.replaceAll(' ', '')]
      const swapped = memo.map((letter, index) => letterToSolve(m2, letter, index))
      return memo.flatMap((letter, forgotten) => {
        if (letter === swapped[forgotten]) return []
        const moves = [
          ...parseMoves(block.scramble, 3),
          ...swapped.flatMap((other, index) => wholeAlg(m2, defaultAlg(m2, index === forgotten ? letter : other))),
          ...(block.parity ? parseMoves(m2.parity!, 3) : []),
          ...solveMemo('corner', block.corners),
        ]
        const state = applyMoves(solvedCube(3), moves)
        expect(isSolved(state, 'corner')).toBe(true)
        return [[...'ABCDFHJTUVWX'].filter((place) => pieceStatus(state, 'edge', place) !== 'solved').join('')]
      })
    })
    expect(wrong).toEqual(['CFH', 'BCH', 'FTW', 'CTW'])
  })

  test('a setup leaves the buffer, UF and DB in their places', () => {
    for (const letter of Object.keys(m2.cases)) {
      const { text, isSetup } = defaultAlg(m2, letter)
      if (!isSetup) continue
      const state = applyMoves(solvedCube(3), parseMoves(text, 3))
      expect(['A', 'U', 'C', 'W'].map((place) => letterAt(state, 'edge', place)).join(''), letter).toBe(`${letter}UCW`)
    }
  })

  test('an odd number of corners with Orozco or 3-style ends solved', () => {
    const [parity, opParity] = algsIn('edge/m2', 'parity')
    // One target of each kind is left: {A}, and {G} in the corners, which is solved as a pair with {B}.
    const comm = parseMoves("[U, R' D R]", 3)
    expect(does(comm, corner('CGB'))).toBe(true)
    const solution = [...solveMemo('edge', 'A', 'm2'), ...parity, ...comm, ...opParity]
    expect(does(solution, edge('UA'), corner('CG'))).toBe(true)
  })

  test('the commutators solve the pairs that stand before them', () => {
    const tip = chaptersOf('edge/m2', 'en').find(({ id }) => id === 'tip-comms')!
    const items = tip.blocks.flatMap((block) => (block.kind === 'list' ? block.items : []))
    expect(items).toHaveLength(8)
    for (const [pair, , alg] of items) {
      if (pair.kind !== 'letters' || alg.kind !== 'alg') throw new Error('Not a pair and an alg')
      expect(does(parseMoves(alg.text, 3), edge(`U${pair.letters}`)), alg.text).toBe(true)
    }
    // The same four patterns, for all targets outside the M slice.
    const inserts = {
      B: "D R2 D'", D: "D' L2 D", E: "F L F'", F: "U F' U'", G: "F L' F'", H: "F L2 F'", J: "D R' D'", L: "D' L D",
      M: "F' R' F", N: "F' R2 F", O: "F' R F", P: "U' F U", R: "D' L' D", T: "D R D'", V: "B D' B'", X: "B D B'",
    }
    for (const [letter, insert] of Object.entries(inserts)) {
      expect(does(parseMoves(`[${insert}, M]`, 3), edge(`UI${letter}`)), letter).toBe(true)
      expect(does(parseMoves(`[M, ${insert}]`, 3), edge(`U${letter}I`)), letter).toBe(true)
      expect(does(parseMoves(`[${insert}, M']`, 3), edge(`US${letter}`)), letter).toBe(true)
      expect(does(parseMoves(`[M', ${insert}]`, 3), edge(`U${letter}S`)), letter).toBe(true)
    }
  })

  test('the flip algs flip what the tips say', () => {
    const [buffer, helper] = algsIn('edge/m2', 'tip-flips')
    expect(does(buffer, edge('UK'), edge('CI'))).toBe(true)
    expect(does(helper, edge('AQ'), edge('CI'))).toBe(true)
  })
})
