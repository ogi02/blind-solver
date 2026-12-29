// @vitest-environment node
import { beforeAll, describe, expect, test } from 'vitest'
import { faceOfIndex, FACES, pieceStickers, stickerIndex } from '../cube/geometry'
import { applyMoves, formatAlg, invert, isSolved, letterTable, PIECE_TYPES, SPEFFZ, letterAt, parseMoves, permutesExactly, pieceStatus, solvedCube, stickerName, stickerOfLetter, turnOf, type CubeState, type Cycle, type MethodId, type Move, type PieceType } from '../cube'
import { checkAlg, defaultAlg, findCaseSet, letterToSolve, loadAllCaseSets, memoMoves, targetMoves, wholeAlg } from '../methods/cases'
import { OP_EDGES, OP_PARITY } from '../methods/op'
import { opMoves, opSolve } from '../methods/opSolve'
import { R2_PARITY } from '../methods/r2'
import { J_PERM } from '../methods/threeStyle'
import { traceWings } from '../methods/r2Trace'
import { traceCenters } from '../methods/u2Trace'
import { methodOf, METHODS } from '../cube/methods'
import { memoSteps } from '../picture/memoSteps'
import { getLesson, setupPicture, solveSteps, tracedMemo, type Block, type Chapter, type SolveBlock, type Span } from './lesson'

// The 3-style algs are in files of their own.
beforeAll(loadAllCaseSets)

const files = Object.keys(import.meta.glob('./content/*.md'))
const names = [...new Set(files.map((file) => file.replace(/^.*\/|\.(en|bg)\.md$/g, '').replace('-', '/')))]
const chaptersOf = (name: string, language: string): Chapter[] => {
  const { all, tips } = getLesson(name, language)!
  return [...all, ...tips]
}
const flatten = (blocks: Block[]): Block[] =>
  blocks.flatMap((block) => {
    if (block.kind === 'choice') return [block, ...flatten(block.basic), ...flatten(block.advanced)]
    if (block.kind === 'stages' || block.kind === 'failures') return [block, ...block.items.flatMap((item) => flatten(item.blocks))]
    if (block.kind === 'more') return [block, ...flatten(block.blocks)]
    return [block]
  })
const spansOf = (block: Block): Span[] => {
  if (block.kind === 'list') return block.items.flat()
  if (block.kind === 'moves') return block.moves.flatMap(({ spans }) => spans)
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
      moves: block.kind === 'moves' ? block.moves.map(({ move }) => move) : undefined,
      items:
        block.kind === 'list'
          ? block.items.length
          : block.kind === 'stages' || block.kind === 'failures'
            ? block.items.map(({ id, blocks }) => `${id}: ${blocks.map(({ kind }) => kind).join(' ')}`)
            : undefined,
      links: block.kind === 'links' ? block.links.map(({ to }) => to) : undefined,
      title: undefined,
      blocks: block.kind === 'more' ? block.blocks.length : undefined,
      basic: undefined,
      advanced: undefined,
      facts: spansOf(block)
        .flatMap((span) => (span.kind === 'alg' ? [span.text] : span.kind === 'letters' ? [`${span.type}:${span.letters}`] : span.kind === 'colour' ? [`colour of ${span.face}`] : span.kind === 'chapter' ? [`chapter ${span.chapter}`] : []))
        .sort(),
    })),
  }))

const solveMemo = (type: PieceType, memo: string, method = 'op') => memoMoves(findCaseSet(type, method)!, memo)

/** As the example shows it, step by step. */
const solveExample = (block: SolveBlock, lesson: string) => {
  const [type, method] = lesson.split('/') as [PieceType, MethodId]
  return solveSteps(block, { type, method }).flatMap((step) =>
    step.kind === 'parity' ? parseMoves(step.alg, 3) : solveMemo(step.kind === 'edges' ? 'edge' : 'corner', step.memo, step.method),
  )
}

// Learn links to the lesson of every method.
test.each(['en', 'bg'])('every method has a lesson (%s)', (language) => {
  const missing = Object.entries(METHODS).flatMap(([type, methods]) => methods.map(({ id }) => `${type}/${id}`)).filter((name) => !getLesson(name, language)?.chapters.length)
  expect(missing).toEqual([])
})

describe.each(names)('%s', (name) => {
  test('says the same in both languages', () => {
    expect(skeleton(chaptersOf(name, 'bg'))).toEqual(skeleton(chaptersOf(name, 'en')))
  })

  const blocks = chaptersOf(name, 'en').flatMap((chapter) => flatten(chapter.blocks))
  const size = name.includes('/') ? findCaseSet(...(name.split('/') as [string, string]))!.size : 5
  test('every alg can be read', () => {
    for (const span of blocks.flatMap(spansOf)) if (span.kind === 'alg') expect(() => parseMoves(span.text, size), span.text).not.toThrow()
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
      if (block.pieces) {
        // Only these pieces are solved, on every cube of the set, and nothing else moves. Wings may end with the parity alg.
        const [step, ...rest] = solveSteps(block, { type: block.pieces.type, method: 'u2' })
        if (step.kind === 'parity') throw new Error('No memo')
        const set = findCaseSet(block.pieces.type, step.method)!
        for (const n of [set.size, ...(set.alsoSizes ?? [])]) {
          const scrambled = applyMoves(solvedCube(n), parseMoves(block.scramble, n))
          const parity = rest.flatMap((other) => (other.kind === 'parity' ? parseMoves(other.alg, n) : []))
          const solved = applyMoves(scrambled, [...memoMoves(set, block.pieces.memo, undefined, n), ...parity])
          expect(isSolved(solved, block.pieces.type), `${n} ${block.scramble}`).toBe(true)
          const others = PIECE_TYPES[n].filter((type) => type !== block.pieces!.type)
          for (const type of others) expect(isSolved(applyMoves(solved, invert(parseMoves(block.scramble, n))), type), type).toBe(true)
        }
        continue
      }
      const moves = [...parseMoves(block.scramble, 3), ...solveExample(block, name)]
      expect(isSolved(applyMoves(solvedCube(3), moves)), block.scramble).toBe(true)
    }
  })
})

test('links to other chapters lead to one of the same lesson, and the last chapter says where a scramble with both memos is', () => {
  const linksIn = (name: string, language: string) =>
    chaptersOf(name, language).flatMap(({ id, blocks }) =>
      flatten(blocks).flatMap(spansOf).flatMap((span) => (span.kind === 'chapter' ? [{ from: id, to: span.chapter, text: span.text }] : [])),
    )
  for (const language of ['en', 'bg']) {
    const found = Object.fromEntries(names.map((name) => [name, linksIn(name, language)] as const).filter(([, links]) => links.length))
    const link = [{ from: 'solve', to: 'parity', text: 'Parity' }]
    expect(found).toEqual({ 'edge/m2': link, 'corner/orozco': link, 'corner/3style': link, 'edge/3style': link })
    for (const name of Object.keys(found)) {
      const { chapters } = getLesson(name, language)!
      expect(chapters.at(-1)!.id).toBe('solve')
      expect(chapters.find(({ id }) => id === 'parity')!.title).toBe('Parity')
      expect(flatten(chapters.at(-1)!.blocks).filter(({ kind }) => kind === 'solve')).toEqual([])
    }
  }
})

test('dividers are only between parts of a text', () => {
  const lists = (blocks: Block[]): Block[][] => [
    blocks,
    ...blocks.flatMap((block) => {
      if (block.kind === 'choice') return [...lists(block.basic), ...lists(block.advanced)]
      if (block.kind === 'more') return lists(block.blocks)
      return block.kind === 'stages' || block.kind === 'failures' ? block.items.flatMap((item) => lists(item.blocks)) : []
    }),
  ]
  const withDividers = new Set<string>()
  for (const name of names) {
    for (const { id, blocks } of chaptersOf(name, 'en')) {
      for (const list of lists(blocks)) {
        const at = list.flatMap(({ kind }, index) => (kind === 'divider' ? [index] : []))
        if (at.length > 0) withDividers.add(name)
        for (const index of at) {
          expect(index, `${name} ${id}`).toBeGreaterThan(0)
          expect(list[index + 1], `${name} ${id}`).toBeDefined()
          expect(list[index + 1].kind, `${name} ${id}`).not.toBe('divider')
        }
      }
    }
  }
  // The pages on letters and notation show their short chapters below each other, each with a heading. Step 7 has only its practice.
  expect(names.filter((name) => !withDividers.has(name)).sort()).toEqual(['first', 'letters', 'notation'])
})

test('the rule on the letters page is the one of the cube model', () => {
  for (const language of ['en', 'bg']) {
    // The learning path shows it above the picture.
    const [{ id, blocks }, places] = chaptersOf('letters', language)
    expect(id).toBe('rule')
    const text = blocks.flatMap(spansOf).map((span) => ('text' in span ? span.text : '')).join('')
    expect([...text.matchAll(/\((\w)\)/g)].map(([, face]) => face)).toEqual([...FACES])
    expect(places.blocks.flatMap(spansOf).flatMap((span) => (span.kind === 'letters' ? [span.letters] : []))).toEqual(['A', 'I', 'C'])
    // The example says that it is about an edge, and its letters are the two stickers of one. As corners they are two pieces.
    const example = places.blocks.map(spansOf).find((spans) => spans.some((span) => span.kind === 'letters' && span.letters === 'I'))!
    expect(example.map((span) => ('text' in span ? span.text : 'letters' in span ? `{${span.letters}}` : '')).join('')).toMatch(language === 'en' ? /An edge sent to \{I\}/ : /Ръб, пратен на \{I\}/)
    const [to, same] = example.flatMap((span) => (span.kind === 'letters' ? [span.letters] : []))
    const sidesOf = (type: PieceType) => [...pieceStickers(3, stickerOfLetter(3, type, to))].sort()
    expect(sidesOf('edge')).toEqual([stickerOfLetter(3, 'edge', to), stickerOfLetter(3, 'edge', same)].sort())
    expect(sidesOf('corner')).not.toContain(stickerOfLetter(3, 'corner', same))
  }
  // The top is next to U; on U it is the back, on D the front.
  const top = { U: 'B', L: 'U', F: 'U', R: 'U', B: 'U', D: 'F' }
  for (const [index, face] of FACES.entries()) {
    const spots = (row: number, column: number) => stickerIndex(3, face, row, column)
    const lettersOf = (type: PieceType) => letterTable(3, type).slice(index * 4, index * 4 + 4)
    expect(lettersOf('corner')).toEqual([spots(0, 0), spots(0, 2), spots(2, 2), spots(2, 0)])
    expect(lettersOf('edge')).toEqual([spots(0, 1), spots(1, 2), spots(2, 1), spots(1, 0)])
    expect(pieceStickers(3, spots(0, 1)).map((place) => faceOfIndex(3, place))).toEqual([face, top[face]])
  }
  expect(['C', 'I'].map((letter) => stickerName(3, 'edge', letter))).toEqual(['UF', 'FU'])
  expect(['C', 'J', 'M'].map((letter) => stickerName(3, 'corner', letter))).toEqual(['UFR', 'FUR', 'RUF'])
})

/** How the texts name the layers, counted from the face that the move turns like. `null` is the slice in the middle. */
const LAYERS: Record<string, [RegExp, readonly number[] | null][]> = {
  en: [
    [/^The middle slice between (\w) and (\w)\./, null],
    [/^The whole cube\./, [1, 2, 3]],
    [/^The (R) face and the slice next to it\./, [1, 2]],
    [/^Only the slice next to (R)\./, [2]],
    [/^Only the third layer from (R)\./, [3]],
    [/^The three layers nearest to (R)\./, [1, 2, 3]],
  ],
  bg: [
    [/^Средният slice между (\w) и (\w)\./, null],
    [/^Целият куб\./, [1, 2, 3]],
    [/^Страната (R) и slice-ът до нея\./, [1, 2]],
    [/^Само slice-ът до (R)\./, [2]],
    [/^Само третият слой от (R)\./, [3]],
    [/^Трите слоя откъм (R)\./, [1, 2, 3]],
  ],
}

test.each([
  ['en', /^The (\w+) face, clockwise$/, /(?:Turns|They turn) like (\w)/, { right: 'R', left: 'L', top: 'U', bottom: 'D', front: 'F', back: 'B' }],
  ['bg', /^(\S+) страна, по часовниковата стрелка$/, /(?:Върти|Въртят) се като (\w)/, { Дясната: 'R', Лявата: 'L', Горната: 'U', Долната: 'D', Предната: 'F', Задната: 'B' }],
] as const)('the notation page explains every move on a cube that has it, with the right layers and direction: %s', (language, clockwise, turnsLike, names) => {
  const groups = chaptersOf('notation', language).flatMap(({ blocks }) => blocks.flatMap((block) => (block.kind === 'moves' ? [block] : [])))
  expect(groups.map(({ size, moves }) => `${size}: ${moves.map(({ move }) => move).join(' ')}`)).toEqual([
    '3: R U F L D B', '3: M E S', '3: Rw', '3: x y z', '5: r Rw 3R 3Rw',
  ])
  for (const [index, { size, moves }] of groups.entries()) {
    for (const { move, spans } of moves) {
      const text = spans.map((span) => ('text' in span ? span.text : '')).join('')
      const face = index === 0 ? (names as Record<string, string>)[clockwise.exec(text)![1]] : turnsLike.exec(text)![1]
      const [turn, like] = [move, face].map((one) => turnOf(size, parseMoves(one, size)[0]))
      expect({ ...turn, layers: [] }, move).toEqual({ ...like, layers: [] })
      if (index === 0) {
        expect(face).toBe(move)
        continue
      }
      const named = LAYERS[language].flatMap(([pattern, layers]) => {
        const found = pattern.exec(text)
        return found ? [{ faces: found.slice(1), layers }] : []
      })
      expect(named, text).toHaveLength(1)
      const [{ faces, layers }] = named
      // Layers are counted from the positive side of the axis, such as R.
      const fromFace = turn.layers.map((layer) => (like.layers[0] === 1 ? layer : size + 1 - layer)).sort()
      expect(fromFace, `${move}: ${text}`).toEqual(layers ?? [(size + 1) / 2])
      // The faces that the text names are on the axis of the move, those of a slice on both sides of it.
      const sides = faces.map((one) => turnOf(size, parseMoves(one, size)[0]))
      expect(sides.map(({ axis }) => axis)).toEqual(faces.map(() => turn.axis))
      expect(new Set(sides.map((side) => side.layers[0])).size).toBe(faces.length)
      if (layers) for (const one of faces) expect(one).toBe(face)
    }
  }
})

const algsIn = (name: string, chapter: string) =>
  flatten(chaptersOf(name, 'en').find(({ id }) => id === chapter)!.blocks)
    .flatMap(spansOf)
    .flatMap((span) => (span.kind === 'alg' ? [parseMoves(span.text, 3)] : []))

test('the letters chapters of the 3x3 lessons have a flat letter picture, those for big cubes the large one', () => {
  const pictures = names.flatMap((name) =>
    chaptersOf(name, 'en').flatMap(({ id, blocks }) =>
      flatten(blocks).flatMap((block) => (block.kind === 'letterPicture' ? [`${name} ${id}: ${block.sizes.join(' ')}${block.isFlat ? ' flat' : ''}`] : [])),
    ),
  )
  expect(pictures.sort()).toEqual([
    'corner/3style letters: 3 flat', 'corner/op letters: 3 flat', 'corner/orozco letters: 3 flat',
    'edge/3style letters: 3 flat', 'edge/m2 letters: 3 flat', 'edge/op letters: 3 flat',
    'tcenter/u2 letters: 5', 'wing/r2 letters: 4 5', 'xcenter/u2 letters: 4 5',
  ])
})

describe('the memo pictures', () => {
  const lessons = names.filter((name) => name.includes('/'))
  const traced = lessons.flatMap((name) =>
    ['tracing', 'breaks'].map((chapter) => {
      const [type, method] = name.split('/') as [PieceType, MethodId]
      const blocks = flatten(chaptersOf(name, 'en').find(({ id }) => id === chapter)!.blocks)
      return { name, chapter, type, method, blocks: blocks.filter((block) => block.kind === 'solve') }
    }),
  )
  const kindsOf = (id: string) => {
    const { blocks, type, method } = traced.find(({ name, chapter }) => `${name} ${chapter}` === id)!
    const { state, memo } = tracedMemo(blocks[0], findCaseSet(type, method)!)
    return memoSteps(state, type, method, memo)
  }

  test('are in the chapters on memorizing and cycle breaks of all nine lessons, and nowhere else', () => {
    expect(lessons).toHaveLength(9)
    expect(traced.map(({ blocks }) => blocks.map(({ isTraced }) => isTraced))).toEqual(Array(18).fill([true]))
    const all = lessons.flatMap((name) => chaptersOf(name, 'en').flatMap(({ blocks }) => flatten(blocks)))
    expect(all.filter((block) => block.kind === 'solve' && block.isTraced)).toHaveLength(18)
  })

  test.each(['en', 'bg'])('nothing above them names the memo: %s', (language) => {
    for (const { name, chapter, type, blocks: [example] } of traced) {
      const memos = example.pieces ? [example.pieces.memo] : [example.edges, example.corners]
      const { blocks } = chaptersOf(name, language).find(({ id }) => id === chapter)!
      const above = blocks.slice(0, blocks.findIndex((block) => block.kind === 'solve'))
      for (const span of above.flatMap(spansOf)) {
        if (span.kind !== 'letters' || span.letters.length === 1) continue
        for (const memo of memos) expect(memo.replaceAll(' ', ''), `${name} ${chapter}, ${type}`).not.toContain(span.letters)
      }
    }
  })

  test.each(traced)('$name, $chapter: the steps give the memo of the text', ({ type, method, chapter, blocks }) => {
    const [block] = blocks
    const written = (block.pieces?.memo ?? (type === 'edge' ? block.edges : block.corners)).replaceAll(' ', '')
    const set = findCaseSet(type, method)!
    const { state, memo, ...rest } = tracedMemo(block, set)
    expect(rest).toEqual({ type, method })
    expect(state.stickers).toEqual(applyMoves(solvedCube(set.size), parseMoves(block.scramble, set.size)).stickers)
    const steps = memoSteps(state, type, method, memo)
    expect(steps.at(-1)!.memo).toBe(written)
    let before = ''
    for (const step of steps) {
      const { kind, at, to, memo: after } = step
      const letterOf = (place: number) => SPEFFZ[letterTable(set.size, type).indexOf(place)]
      expect(after).toBe(kind === 'buffer' ? before : before + letterOf(kind === 'start' || kind === 'closing' ? at : to!))
      if (to !== undefined) {
        const home = state.stickers[at]
        if (type === 'xcenter' || type === 'tcenter') expect(faceOfIndex(set.size, home)).toBe(faceOfIndex(set.size, to))
        else expect(home).toBe(to)
      }
      before = after
    }
    expect(steps.some(({ kind }) => kind === 'start')).toBe(chapter === 'breaks')
  })

  test('cycle breaks, flips and twists are where the texts say', () => {
    const starts = (id: string) => kindsOf(id).flatMap(({ kind, memo }) => (kind === 'start' ? [memo] : []))
    expect(starts('edge/op breaks')).toEqual(['ERLCKA'])
    expect(starts('edge/m2 breaks')).toEqual(['GIRVNA'])
    expect(starts('edge/3style breaks')).toEqual(['PMSAKHLTVGD'])
    expect(starts('corner/op breaks')).toEqual(['NDCTGH'])
    expect(starts('corner/orozco breaks')).toEqual(['TGENDH'])
    expect(starts('corner/3style breaks')).toEqual(['LA', 'LAPQWED'])
    expect(starts('wing/r2 breaks')).toEqual(['GPA'])
    expect(starts('xcenter/u2 breaks')).toEqual(['EXNH'])
    expect(starts('tcenter/u2 breaks')).toEqual(['VAHWNJ'])
  })
})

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

test('the parity alg is an Ra perm, and not an Rb perm', () => {
  expect(algsIn('edge/op', 'parity')).toEqual([parseMoves(OP_PARITY, 3)])
  // The common ones, from any side and with any turn of U before and after.
  const turns = ['', 'U', 'U2', "U'"].map((turn) => parseMoves(turn, 3))
  const sides = ['', 'y', 'y2', "y'"].map((turn) => parseMoves(turn, 3))
  const after = (moves: Move[]) => applyMoves(solvedCube(3), moves).stickers.join()
  const isLike = (perm: string) =>
    sides.some((side) => turns.some((first) => turns.some((last) => after([...side, ...first, ...parseMoves(perm, 3), ...last, ...invert(side)]) === after(parseMoves(OP_PARITY, 3)))))
  expect(isLike("R U' R' U' R U R D R' U' R D' R' U2 R'")).toBe(true)
  expect(isLike("R' U2 R U2 R' F R U R' U' R' F' R2")).toBe(false)
  // That one is an Rb perm: its mirror image is an Ra perm.
  expect(isLike("L U2 L' U2 L F' L' U' L U L F L2")).toBe(true)
})

test.each([
  ['edge/op', 'B', /[BM]/],
  ['edge/m2', 'U', /[UK]/],
])('the tip without a parity alg for %s: the same scramble as in the parity chapter, traced as if UB and UL had changed places', (name, buffer, ends) => {
  const exampleIn = (chapter: string) => {
    const found = chaptersOf(name, 'en').find(({ id }) => id === chapter)!.blocks.filter((block) => block.kind === 'solve')
    expect(found).toHaveLength(1)
    return found[0]
  }
  const [basic, tip] = [exampleIn('parity'), exampleIn('tip-swap')]
  expect({ ...tip, edges: '', parity: '' }).toEqual({ ...basic, edges: '', parity: '' })
  expect([basic.parity, tip.parity]).toEqual(['parity', ''])
  const state = applyMoves(solvedCube(3), parseMoves(tip.scramble, 3))
  const swapped = (letter: string) => ({ A: 'D', D: 'A', Q: 'E', E: 'Q' })[letter] ?? letter
  for (const [memo, homeOf] of [[basic.edges, (letter: string) => letter], [tip.edges, swapped]] as const) {
    let at = buffer
    for (const letter of memo) {
      expect(homeOf(letterAt(state, 'edge', at))).toBe(letter)
      at = letter
    }
    // Back at the buffer: the memo is complete.
    expect(homeOf(letterAt(state, 'edge', at))).toMatch(ends)
  }
  // What the text says about Q: the piece after O, and the one that is there.
  expect([letterAt(state, 'edge', 'O'), letterAt(state, 'edge', 'Q')]).toEqual(['Q', 'E'])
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

const opExamples = (type: 'corner' | 'edge') =>
  ['tracing', 'breaks'].map((chapter) => {
    const example = chaptersOf(`${type}/op`, 'en').find(({ id }) => id === chapter)!.blocks.find((block) => block.kind === 'solve')
    if (example?.kind !== 'solve') throw new Error('No example')
    return { memo: (type === 'edge' ? example.edges : example.corners).replaceAll(' ', ''), state: applyMoves(solvedCube(3), parseMoves(example.scramble, 3)) }
  })

test('the examples to follow in the lessons on OP mix only the pieces of the lesson, with an even number of letters', () => {
  for (const [type, other] of [['corner', 'edge'], ['edge', 'corner']] as const) {
    for (const { state, memo } of opExamples(type)) {
      expect(isSolved(state, other)).toBe(true)
      expect(memo.length % 2).toBe(0)
    }
  }
})

test('corners alone, after an odd number of letters: all of them are solved, only UB and UL are swapped', () => {
  const scramble = "R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2"
  const solved = applyMoves(solvedCube(3), [...parseMoves(scramble, 3), ...solveMemo('corner', 'FLMXNOK')])
  expect(isSolved(solved, 'corner')).toBe(true)
  expect(permutesExactly(3, solveMemo('corner', 'V'), [{ type: 'corner', letters: ['E', 'V'] }, { type: 'edge', letters: ['A', 'D'] }])).toBe(true)
})

test('with the buffer piece in the buffer from the start, a cycle break first solves the cube, without letters for the buffer', () => {
  const pieceOf = (type: PieceType, letter: string) => [...stickerName(3, type, letter)].sort().join()
  /** As the lessons on OP explain it. */
  const trace = (state: ReturnType<typeof solvedCube>, type: 'corner' | 'edge', buffer: string) => {
    const seen = new Set([pieceOf(type, buffer)])
    let memo = ''
    let next = letterAt(state, type, buffer)
    for (; !seen.has(pieceOf(type, next)); next = letterAt(state, type, next)) {
      memo += next
      seen.add(pieceOf(type, next))
    }
    for (const start of SPEFFZ) {
      if (seen.has(pieceOf(type, start)) || pieceStatus(state, type, start) === 'solved') continue
      memo += start
      for (let at = start; ; at = next) {
        next = letterAt(state, type, at)
        memo += next
        seen.add(pieceOf(type, next))
        if (pieceOf(type, next) === pieceOf(type, start)) break
      }
    }
    return memo
  }
  // Always the same scrambles.
  let seed = 1
  const below = (limit: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * limit)
  const found = new Set<string>()
  for (let count = 0; count < 400; count++) {
    const scramble = Array.from({ length: 25 }, () => `${FACES[below(6)]}${['', "'", '2'][below(3)]}`).join(' ')
    const state = applyMoves(solvedCube(3), parseMoves(scramble, 3))
    const statuses = [pieceStatus(state, 'corner', 'E'), pieceStatus(state, 'edge', 'B')]
    if (statuses.every((status) => status === 'elsewhere')) continue
    statuses.forEach((status, index) => found.add(`${['corner', 'edge'][index]} ${status}`))
    const memo = { corners: trace(state, 'corner', 'E'), edges: trace(state, 'edge', 'B') }
    expect(memo.corners).not.toMatch(/[EAR]/)
    expect(memo.edges).not.toMatch(/[BM]/)
    expect(isSolved(applyMoves(state, opMoves(opSolve(memo)))), scramble).toBe(true)
  }
  expect([...found].filter((one) => !one.endsWith('elsewhere')).sort()).toEqual(['corner solved', 'corner twisted-ccw', 'corner twisted-cw', 'edge flipped', 'edge solved'])
})

test('the setups that the lessons on OP name are those of the app, and are undone as written', () => {
  for (const type of ['corner', 'edge'] as const) {
    const set = findCaseSet(type, 'op')!
    for (const language of ['en', 'bg']) {
      const { blocks } = chaptersOf(`${type}/op`, language).find(({ id }) => id === 'setups')!
      const items = blocks.flatMap((block) => (block.kind === 'list' ? block.items : []))
      expect(items).toHaveLength(type === 'corner' ? 3 : 2)
      // The letter in the pictures is not in the list too.
      const shown = blocks.flatMap((block) => (block.kind === 'setup' ? [block.letter] : []))
      expect(shown).toEqual([type === 'corner' ? 'T' : 'L'])
      expect(items.flat().flatMap((span) => (span.kind === 'letters' ? [span.letters] : []))).not.toContain(shown[0])
      for (const item of items) {
        const letter = item.flatMap((span) => (span.kind === 'letters' ? [span.letters] : []))[0]
        const algs = item.flatMap((span) => (span.kind === 'alg' ? [span.text] : []))
        const setup = parseMoves(set.cases[letter], 3)
        expect(algs[0] ?? '', letter).toBe(set.cases[letter])
        expect(parseMoves(algs.at(-1) ?? '', 3), letter).toEqual(algs.length ? invert(setup) : [])
      }
    }
  }
  // The steps of the first solving show them.
  expect([...algsIn('corner/op', 'tracing'), ...algsIn('edge/op', 'tracing')]).toEqual([])
})

test.each([['corner', 'T', 'E', 'V'], ['edge', 'L', 'B', 'D']] as const)('the setup pictures of %s %s: the target comes to the helper, is swapped there and goes back', (type, target, buffer, helper) => {
  const set = findCaseSet(type, 'op')!
  const { kind, steps } = setupPicture(set, target)!
  expect(kind).toBe('setup')
  expect(steps.map((step) => step.kind)).toEqual(['start', 'setup', 'swap', 'undoSetup'])
  expect(steps.map(({ moves }) => moves)).toEqual(['', set.cases[target], set.swap!.alg, formatAlg(invert(parseMoves(set.cases[target], 3)), 3)])
  steps.slice(1).forEach(({ moves, state }, index) => expect(state.stickers).toEqual(applyMoves(steps[index].state, parseMoves(moves, 3)).stickers))
  /** Where the piece of a place is after each step. */
  const placesOf = (letter: string) => steps.map(({ state }) => SPEFFZ[letterTable(3, type).indexOf(state.stickers.indexOf(stickerOfLetter(3, type, letter)))])
  expect(placesOf(target)).toEqual([buffer, buffer, helper, target])
  expect(placesOf(buffer)).toEqual([target, helper, buffer, buffer])
  // "Every letter has these pictures in the Algorithms tab."
  for (const letter of Object.keys(set.cases)) expect(setupPicture(set, letter), letter).not.toBeNull()
})

test('the slices tip: E for Dw and M for Lw work in every setup for the edges', () => {
  const asSlices = (setup: string) => setup.replaceAll('Dw', 'E').replaceAll('Lw', 'M')
  const wide = Object.entries(OP_EDGES.cases).filter(([, setup]) => setup.includes('w'))
  expect(wide.map(([letter]) => letter).join('')).toBe('ACEFGHIJKNOPQST')
  for (const [letter, setup] of wide) {
    expect(checkAlg(OP_EDGES, letter, asSlices(setup)), letter).toMatchObject({ alg: { isSetup: true } })
  }
  const items = chaptersOf('edge/op', 'en').find(({ id }) => id === 'tip-slices')!.blocks.flatMap((block) => (block.kind === 'list' ? block.items : []))
  expect(items).toHaveLength(3)
  for (const item of items) {
    const [letter] = item.flatMap((span) => (span.kind === 'letters' ? [span.letters] : []))
    const algs = item.flatMap((span) => (span.kind === 'alg' ? [span.text] : []))
    expect(algs).toEqual([asSlices(OP_EDGES.cases[letter]), OP_EDGES.cases[letter]])
  }
})

test('the examples are traced as the lessons explain', () => {
  const trace = (type: 'corner' | 'edge', buffer: string) => {
    const [{ state }] = opExamples(type)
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
  expect(trace('corner', 'E')).toBe('IVXLJQ')
})

describe('the M2 lesson', () => {
  const m2 = findCaseSet('edge', 'm2')!
  const edge = (letters: string): Cycle => ({ type: 'edge', letters: [...letters] })
  const corner = (letters: string): Cycle => ({ type: 'corner', letters: [...letters] })
  const does = (moves: Move[], ...cycles: Cycle[]) => permutesExactly(3, moves, cycles)

  test('the examples are traced as it explains', () => {
    const blocks = chaptersOf('edge/m2', 'en').flatMap((chapter) => flatten(chapter.blocks))
    const solves = blocks.flatMap((block) => (block.kind === 'solve' ? [block] : []))
    // The last one is the tip without a parity alg. Every letter is where the piece at the letter before it belongs.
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
    const [parity, opParity, ...more] = algsIn('edge/m2', 'parity')
    expect(more).toEqual([])
    // One target of each kind is left: {A}, and {G} in the corners, which is solved as a pair with {B}.
    const comm = parseMoves("[U, R' D R]", 3)
    expect(does(comm, corner('CGB'))).toBe(true)
    const solution = [...solveMemo('edge', 'A', 'm2'), ...parity, ...comm, ...opParity]
    expect(does(solution, edge('UA'), corner('CG'))).toBe(true)
  })

  const tip = (id: string) => chaptersOf('edge/m2', 'en').find((chapter) => chapter.id === id)!
  const inMSlice = [...'CWIS']
  const outside = Object.keys(m2.cases).filter((letter) => !inMSlice.includes(letter))

  /** The steps of a tip for whole pairs, as written: first the patterns, then the same with the setup of J. */
  const pairTip = (id: string) => {
    const [patterns, examples] = tip(id).blocks.flatMap((block) => (block.kind === 'list' ? [block.items] : []))
    const rows = patterns.map(([letter, ...steps]) => {
      if (letter.kind !== 'letters') throw new Error('No letter')
      const text = steps.map((span) => ('text' in span ? span.text : '')).join('')
      const [, place, pattern] = / is (first|second): (.+)$/.exec(text)!
      return { letter: letter.letters, isFirst: place === 'first', pattern: pattern.split(', ') }
    })
    const pairWith = ({ letter, isFirst }: (typeof rows)[number], other: string) => (isFirst ? letter + other : other + letter)
    const solve = ({ pattern }: (typeof rows)[number], other: string, own = m2.cases[other]) => {
      const setup = parseMoves(own, 3)
      return pattern.flatMap((step) => (step === 'setup' ? setup : step === 'undo' ? invert(setup) : parseMoves(step, 3)))
    }
    return { rows, examples, pairWith, solve }
  }

  test.each([
    ['tip-comms', 'IISS', [...'AQ']],
    ['tip-comms-short', 'CCWW', []],
  ])('%s: whole pairs with the setup of the other target, for all that it claims', (id, letters, not) => {
    const { rows, examples, pairWith, solve } = pairTip(id)
    expect(rows.map(({ letter }) => letter).join('')).toBe(letters)
    expect(rows.map(({ isFirst }) => isFirst)).toEqual([true, false, true, false])
    expect(outside).toHaveLength(18)
    for (const row of rows) {
      const works = outside.filter((other) => does(solve(row, other), edge(`U${pairWith(row, other)}`)))
      expect(works, `${row.letter} ${row.pattern}`).toEqual(outside.filter((other) => !not.includes(other)))
      // Those in the M slice have an alg and no setup.
      for (const other of inMSlice) if (other !== row.letter) expect(does(solve(row, other), edge(`U${pairWith(row, other)}`)), other).toBe(false)
    }
    // The example is the pattern with J, step by step.
    expect(examples).toHaveLength(4)
    for (const [index, [pair, ...steps]] of examples.entries()) {
      const row = rows[index]
      expect(pair).toMatchObject({ kind: 'letters', letters: pairWith(row, 'J') })
      const algs = steps.flatMap((span) => (span.kind === 'alg' ? [span.text] : []))
      expect(algs).toEqual(row.pattern.map((step) => (step === 'setup' ? m2.cases.J : step === 'undo' ? "U R' U'" : step)))
      expect(does(parseMoves(algs.join(' '), 3), edge(`U${pairWith(row, 'J')}`))).toBe(true)
    }
  })

  test('the pair tips with the setups of the other tips: C and W do not work with those that turn the cube', () => {
    const setups = (id: string) =>
      tip(id).blocks.flatMap((block) => (block.kind === 'case' && block.setup ? [{ letter: block.letter, setup: block.setup }] : []))
    const [turning, still] = [setups('tip-algs'), setups('tip-setups')]
    expect(turning.map(({ letter }) => letter).join('')).toBe('MOEGNH')
    // As the tip names them.
    for (const { setup } of turning) expect(setup).toMatch(/^(x'|l|r') /)
    expect(still.map(({ letter }) => letter).join('')).toBe('HN')
    const works = (id: string, { letter, setup }: (typeof still)[number]) => {
      const { rows, pairWith, solve } = pairTip(id)
      return rows.map((row) => does(solve(row, letter, setup), edge(`U${pairWith(row, letter)}`)))
    }
    for (const one of [...turning, ...still]) expect(works('tip-comms', one), one.setup).toEqual([true, true, true, true])
    for (const one of still) expect(works('tip-comms-short', one), one.setup).toEqual([true, true, true, true])
    for (const one of turning) expect(works('tip-comms-short', one), one.setup).toEqual([false, false, false, false])
  })

  test('next to A, a second I is done as S', () => {
    expect(does([...parseMoves('M2', 3), ...parseMoves(m2.cases.S, 3)], edge('UAI'))).toBe(true)
  })

  test('the pair tips say where they do not work, and that a pair with swapped letters goes wrong', () => {
    const lettersIn = (id: string) => tip(id).blocks.flatMap((block) => (block.kind === 'text' || block.kind === 'remark' ? [spansOf(block)] : [])).slice(-2)
      .map((spans) => spans.flatMap((span) => (span.kind === 'letters' ? [span.letters] : [])).join(' '))
    expect(lettersIn('tip-comms')).toEqual(['A Q C W I S AI S', 'JI JS'])
    expect(lettersIn('tip-comms-short')).toEqual(['A Q A C W I S', 'JC JW'])
    for (const [id, traced, remembered] of [['tip-comms', 'JI', 'JS'], ['tip-comms-short', 'JC', 'JW']]) {
      expect([...traced].map((letter, index) => letterToSolve(m2, letter, index)).join('')).toBe(remembered)
      const { rows, pairWith, solve } = pairTip(id)
      const wrong = rows.find((row) => pairWith(row, 'J') === remembered)!
      expect(does(solve(wrong, 'J'), edge(`U${traced}`))).toBe(false)
    }
  })

  test('the setups for H and N: the one without a rotation, and the one that saves it', () => {
    const cases = (id: string) =>
      Object.fromEntries(tip(id).blocks.flatMap((block) => (block.kind === 'case' && block.setup ? [[block.letter, block.setup]] : [])))
    expect(cases('tip-setups')).toEqual({ H: "u' L' u", N: "u R u'" })
    const turned = cases('tip-algs')
    const whole = (setup: string) => `${setup} M2 ${formatAlg(invert(parseMoves(setup, 3)), 3)}`
    const [first, second, third] = [whole("U R U'"), whole(turned.M), whole(turned.N)]
    expect(does(parseMoves(`${first} ${whole("u R u'")}`, 3), edge('UJN'))).toBe(true)
    const stickers = (alg: string) => applyMoves(solvedCube(3), parseMoves(alg, 3)).stickers
    expect(stickers('x l')).toEqual(stickers('R'))
    // The pair of the example is just the two algs, with x and l as one R.
    const joined = `${second} ${third}`
    expect(joined).toContain(' x l ')
    const [pair] = algsIn('edge/m2', 'tip-setups').slice(-1)
    expect(formatAlg(pair, 3)).toBe(joined.replace(' x l ', ' R '))
    expect(does(pair, edge('UMN'))).toBe(true)
  })

  test('the flip alg flips UF and UB, also with all four U turned the other way, but not with only some', () => {
    const algs = tip('tip-flips').blocks.flatMap((block) => (block.kind === 'text' && block.spans.length === 1 && block.spans[0].kind === 'alg' ? [block.spans[0].text] : []))
    expect(algs).toEqual(["M' U M' U M' U2 M U M U M U2"])
    const works = Array.from({ length: 16 }, (_, choice) => {
      let turn = 0
      return algs[0].replace(/U(?!2)/g, () => ((choice >> turn++) & 1 ? "U'" : 'U'))
    }).filter((alg) => does(parseMoves(alg, 3), edge('AQ'), edge('CI')))
    expect(works).toEqual([algs[0], "M' U' M' U' M' U2 M U' M U' M U2"])
  })
})

/** Every letter from the buffer on. A new cycle starts at the first unsolved place, and ends with the letter where it comes back. */
function traceAll(state: CubeState, type: 'edge' | 'corner', buffer: string, swap: Record<string, string> = {}) {
  const places = [...SPEFFZ]
  const pieceOf = (letter: string) => [...pieceStickers(3, stickerOfLetter(3, type, letter))].sort().join()
  const homeOf = (letter: string) => {
    const home = letterAt(state, type, letter)
    return swap[home] ?? home
  }
  const done = new Set([pieceOf(buffer)])
  let cycles = ''
  for (let at = homeOf(buffer); pieceOf(at) !== pieceOf(buffer); at = homeOf(at)) {
    cycles += at
    done.add(pieceOf(at))
  }
  for (const start of places) {
    if (done.has(pieceOf(start)) || homeOf(start) === start) continue
    cycles += ` ${start}`
    done.add(pieceOf(start))
    let at = homeOf(start)
    for (; pieceOf(at) !== pieceOf(start); at = homeOf(at)) {
      cycles += at
      done.add(pieceOf(at))
    }
    cycles += at
  }
  return type === 'corner' ? cycles.replaceAll(' ', '') : cycles.trim()
}
/** For M2, as if UF and UR had changed places. */
const traceSwapped = (state: CubeState) => traceAll(state, 'edge', 'U', { C: 'B', B: 'C', I: 'M', M: 'I' })

describe('the Orozco lesson', () => {
  const orozco = findCaseSet('corner', 'orozco')!
  const blocks = chaptersOf('corner/orozco', 'en').flatMap((chapter) => flatten(chapter.blocks))
  const solves = blocks.flatMap((block) => (block.kind === 'solve' ? [block] : []))
  const corner = (letters: string): Cycle => ({ type: 'corner', letters: [...letters] })
  const edge = (letters: string): Cycle => ({ type: 'edge', letters: [...letters] })
  const insert = (letter: string) => defaultAlg(orozco, letter).text

  test('the examples are traced from UFR, as in OP', () => {
    const broken = solves.map(({ scramble, corners }) => {
      const state = applyMoves(solvedCube(3), parseMoves(scramble, 3))
      return corners.split(' ').flatMap((cycle, index) =>
        [...cycle].filter((letter, at) => (at > 0 || index === 0) && letterAt(state, 'corner', at > 0 ? cycle[at - 1] : 'C') !== letter),
      )
    })
    expect(broken).toEqual(solves.map(() => []))
    expect(solves.map(({ corners }) => corners)).toEqual(['NRFKSU', 'TGEND HVH', 'HQWVAIG', 'HQWVAIG', 'HQWVAIG'])
    // The colours that the text names.
    expect(['N', 'R', 'F'].map((letter) => stickerName(3, 'corner', letter))).toEqual(['RUB', 'BUL', 'LUF'])
  })

  test('one target goes as the first chapter explains', () => {
    const state = (alg: string) => applyMoves(solvedCube(3), parseMoves(alg, 3))
    expect(insert('O')).toBe("R D R'")
    // The insert brings the target to UBR, and the rest of the U layer is as it was.
    expect(letterAt(state("R D R'"), 'corner', 'B')).toBe('O')
    expect(isSolved(applyMoves(state("R D R'"), parseMoves("R D' R'", 3)))).toBe(true)
    // After U' the buffer piece is at UBR, and the target at UBL.
    expect(['B', 'A'].map((letter) => letterAt(state("R D R' U'"), 'corner', letter))).toEqual(['C', 'O'])
    expect(permutesExactly(3, parseMoves("[R D R', U']", 3), [corner('COB')])).toBe(true)
    // Backwards for the second target.
    expect(permutesExactly(3, parseMoves("[U', R D R']", 3), [corner('CBO')])).toBe(true)
    // The pair in fewer moves, from the tips.
    const cancelled = algsIn('corner/orozco', 'tip-cancel').at(-1)!
    expect(permutesExactly(3, cancelled, [corner('COH')])).toBe(true)
  })

  test('the inserts are the ones that the text builds', () => {
    expect(['O', 'H', 'L', 'T', 'K', 'G'].map(insert)).toEqual(["R D R'", "R D' R'", "R D2 R'", "B' D' B", "B' D B", "B' D2 B"])
    expect(['P', 'S', 'V', 'U', 'X'].map(insert)).toEqual(['P', 'S', 'V', 'U', 'X'].map((letter, index) =>
      `${['D', "D'", 'D', 'D2', "D'"][index]} ${insert('PS'.includes(letter) ? { P: 'T', S: 'O' }[letter]! : 'W')}`,
    ))
  })

  test('the two steps for special targets leave the buffer and UBR alone', () => {
    for (const move of ['L', "L'", 'L2']) {
      const state = applyMoves(solvedCube(3), parseMoves(move, 3))
      expect([...'CJMBNQ'].map((letter) => letterAt(state, 'corner', letter)).join('')).toBe('CJMBNQ')
    }
    const backwards = algsIn('corner/orozco', 'special').at(-1)!
    expect(permutesExactly(3, backwards, [corner('CBD')])).toBe(true)
  })

  test('parity: an odd number of corners swaps UFR and UBR, and each edge method puts them back', () => {
    const [example] = solves.filter(({ corners }) => corners.replaceAll(' ', '').length % 2 === 1)
    const state = applyMoves(solvedCube(3), [...parseMoves(example.scramble, 3), ...solveMemo('corner', example.corners, 'orozco')])
    expect([...'CBA'].map((letter) => letterAt(state, 'corner', letter)).join('')).toBe('BCA')
    expect([...SPEFFZ].filter((letter) => pieceStatus(state, 'corner', letter) !== 'solved').join('')).toBe('BCJMNQ')
    // 3-style: UF and UR swapped by the memo, and the J-perm.
    const [jPerm, ...more] = algsIn('corner/orozco', 'parity')
    expect(more).toEqual([])
    const opParity = parseMoves(OP_PARITY, 3)
    expect(permutesExactly(3, jPerm, [edge('CB'), corner('CB')])).toBe(true)
    // M2: the alg of OP swaps UFR and UBR, and UB and UL.
    expect(permutesExactly(3, opParity, [edge('AD'), corner('CB')])).toBe(true)
    // As the lesson on M2 says: if the last target is a side of UBR, its alg is all that is needed.
    for (const last of 'NQ') {
      const scrambled = applyMoves(solvedCube(3), invert([...targetMoves(orozco, last, 0), ...opParity]))
      // The memo is just that letter: the piece at it belongs to the buffer.
      expect(letterAt(scrambled, 'corner', 'C')).toBe(last)
      expect('CJM').toContain(letterAt(scrambled, 'corner', last))
    }
  })

  test('the tip for M2 edges: the scramble of the parity chapter, with UF and UR swapped in the memo and only the J-perm', () => {
    const examplesIn = (chapter: string) => flatten(chaptersOf('corner/orozco', 'en').find(({ id }) => id === chapter)!.blocks).filter((block) => block.kind === 'solve')
    const [tip, ...more] = examplesIn('tip-swap')
    expect(more).toEqual([])
    const basic = examplesIn('parity').find(({ edgeMethod }) => edgeMethod === 'm2')!
    expect({ ...tip, edges: '', parity: '' }).toEqual({ ...basic, edges: '', parity: '' })
    const kindsOf = (block: SolveBlock) => solveSteps(block, { type: 'corner', method: 'orozco' }).map((step) => (step.kind === 'parity' ? step.alg : step.kind))
    expect(kindsOf(basic)).toEqual(['edges', findCaseSet('edge', 'm2')!.parity, 'corners', OP_PARITY])
    expect(kindsOf(tip)).toEqual(['edges', 'corners', J_PERM])
    expect(algsIn('corner/orozco', 'tip-swap')).toEqual([parseMoves(J_PERM, 3)])

    const state = applyMoves(solvedCube(3), parseMoves(tip.scramble, 3))
    expect(traceSwapped(state)).toBe(tip.edges)
    // What the text says: the pieces at H and at the end belong to I and M, and the one at M is that of the buffer.
    expect(['H', tip.edges.at(-2)!, 'M'].map((letter) => letterAt(state, 'edge', letter)).join('')).toBe('IMK')
  })

  test('the tip for M2 edges works for any scramble with parity', () => {
    const m2 = findCaseSet('edge', 'm2')!
    const jPerm = parseMoves(J_PERM, 3)
    const faces = ['U', 'R', 'F', 'D', 'L', 'B']
    let seed = 1
    const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below
    let odd = 0
    let inPlace = 0
    for (let count = 0; count < 200; count++) {
      const scramble = Array.from({ length: 25 }, () => faces[random(6)] + ['', "'", '2'][random(3)]).join(' ')
      const state = applyMoves(solvedCube(3), parseMoves(scramble, 3))
      const corners = traceAll(state, 'corner', 'C')
      if (corners.length % 2 === 0) continue
      odd++
      if (['C', 'B'].some((letter) => letterAt(state, 'edge', letter) === letter)) inPlace++
      const edges = traceSwapped(state).replaceAll(' ', '')
      expect(edges.length % 2, scramble).toBe(0)
      const solved = applyMoves(state, [...memoMoves(m2, edges), ...memoMoves(orozco, corners), ...jPerm])
      expect(isSolved(solved), scramble).toBe(true)
    }
    expect(odd).toBeGreaterThan(50)
    // Also with UF or UR in its place, which then counts as unsolved.
    expect(inPlace).toBeGreaterThan(5)
  })

  test('a pair does the same as in 3-style, so the two can be mixed', () => {
    const threeStyle = findCaseSet('corner', '3style')!
    const pairs = Object.keys(threeStyle.cases)
    expect(pairs).toHaveLength(420)
    for (const pair of pairs) {
      const [own, other] = [memoMoves(orozco, pair), memoMoves(threeStyle, pair)].map((moves) => applyMoves(solvedCube(3), moves).stickers.join())
      expect(own, pair).toBe(other)
    }
  })

  test('a second target that is not done backwards leaves exactly three wrong corners, or two for UBR', () => {
    const wrong = solves.flatMap((block) => {
      const steps = solveSteps(block, { type: 'corner', method: 'orozco' })
      const memo = [...block.corners.replaceAll(' ', '')]
      return memo.flatMap((_, forgotten) => {
        if (forgotten % 2 === 0) return []
        const moves = steps.flatMap((step) => {
          if (step.kind === 'parity') return parseMoves(step.alg, 3)
          if (step.kind === 'edges') return solveMemo('edge', step.memo, step.method)
          return memo.flatMap((letter, index) => (index === forgotten ? targetMoves(orozco, letter, 0) : targetMoves(orozco, letter, index)))
        })
        const state = applyMoves(solvedCube(3), [...parseMoves(block.scramble, 3), ...moves])
        expect(isSolved(state, 'edge')).toBe(true)
        const pieces = new Set([...SPEFFZ].filter((letter) => pieceStatus(state, 'corner', letter) !== 'solved').map((letter) => stickerName(3, 'corner', letter).split('').sort().join('')))
        return [pieces.size === ('NQ'.includes(memo[forgotten]) ? 2 : 3)]
      })
    })
    // With N or Q, two corners are twisted.
    expect(wrong).toHaveLength(16)
    expect(wrong.every(Boolean)).toBe(true)
  })

  test('the twist alg does what the tip says', () => {
    const [twist] = algsIn('corner/orozco', 'tip-twists')
    const twisted = applyMoves(solvedCube(3), twist)
    expect(['C', 'D'].map((letter) => pieceStatus(twisted, 'corner', letter))).toEqual(['twisted-cw', 'twisted-ccw'])
    expect(permutesExactly(3, twist, [corner('CJM'), corner('DIF')]) || permutesExactly(3, twist, [corner('CMJ'), corner('DFI')])).toBe(true)
  })
})

describe('the x-center U2 lesson', () => {
  const u2 = findCaseSet('xcenter', 'u2')!
  const blocks = chaptersOf('xcenter/u2', 'en').flatMap((chapter) => flatten(chapter.blocks))
  const solves = blocks.flatMap((block) => (block.kind === 'solve' ? [{ scramble: block.scramble, xcenters: block.pieces?.memo ?? '' }] : []))
  const scrambled = (n: 4 | 5, scramble: string) => applyMoves(solvedCube(n), parseMoves(scramble, n))

  test('the examples are traced as it explains, on 4x4 and 5x5', () => {
    for (const { scramble, xcenters } of solves)
      for (const n of [4, 5] as const) expect(traceCenters(scrambled(n, scramble), 'xcenter'), `${n} ${scramble}`).toBe(xcenters)
    expect(solves.map(({ xcenters }) => xcenters)).toEqual(['WBXDENHO', 'JVQCKWTM', 'EXNHKOTH', 'NWEBOXHC', 'RMINCEOFTKVHDWLXPC'])
    // The adjusted letters that the text names.
    expect([...'WBXD'].map((letter, index) => letterToSolve(u2, letter, index)).join('')).toBe('WDXB')
  })

  test('the setups are the ones that the text names', () => {
    const named = { E: "r u r'", J: "f' u f", G: "r' d r", F: "f r f' r'", V: "r2 D' r2 D r2" }
    for (const [letter, setup] of Object.entries(named)) expect(defaultAlg(u2, letter).text, letter).toBe(setup)
    const length = (letter: string) => parseMoves(u2.cases[letter], 4).length
    const sides = [...'EFGHIJKLMNOPQRST']
    expect(sides.filter((letter) => length(letter) === 4).join('')).toBe('FKPQ')
    expect(sides.filter((letter) => length(letter) === 3)).toHaveLength(12)
    // The turns that bring the other three of the D face to V first.
    const spans = blocks.flatMap(spansOf)
    const first = ['U', 'W', 'X'].map((letter) => {
      const at = spans.findIndex((span, index) => span.kind === 'letters' && span.letters === letter && spans[index + 2]?.kind === 'alg')
      const move = spans[at + 2]
      return move.kind === 'alg' ? move.text : ''
    })
    expect(first).toEqual(['D', "D'", 'D2'])
    for (const [index, letter] of ['U', 'W', 'X'].entries()) expect(u2.cases[letter]).toBe(`${first[index]} ${u2.cases.V}`)
    const cases = chaptersOf('xcenter/u2', 'en').find(({ id }) => id === 'special')!.blocks.flatMap((block) => flatten([block])).filter((block) => block.kind === 'case')
    expect(cases.map(({ letter }) => letter).join('')).toBe('BD')
    for (const { letter, setup, alg } of cases) expect(setup || alg, letter).toBe(u2.cases[letter])
  })

  test('the commutators solve the pairs that stand before them', () => {
    const tip = chaptersOf('xcenter/u2', 'en').find(({ id }) => id === 'tip-comms')!
    const items = tip.blocks.flatMap((block) => (block.kind === 'list' ? block.items : []))
    expect(items).toHaveLength(2)
    for (const [pair, , alg] of items) {
      if (pair.kind !== 'letters' || alg.kind !== 'alg') throw new Error('Not a pair and an alg')
      for (const n of [4, 5] as const) {
        const cycle: Cycle[] = [{ type: 'xcenter', letters: [...`A${pair.letters}`] }]
        expect(permutesExactly(n, parseMoves(alg.text, n), cycle), alg.text).toBe(true)
        expect(permutesExactly(n, memoMoves(u2, pair.letters, undefined, n), cycle), pair.letters).toBe(true)
      }
    }
    // The algs of B and D without their U2.
    expect(items.map(([pair, , alg]) => [pair, alg].map((span) => (span.kind === 'letters' ? span.letters : 'text' in span ? span.text : '')))).toEqual([
      ['BC', u2.cases.B.replace(/ U2$/, '')],
      ['CB', u2.cases.D.replace(/^U2 /, '')],
    ])
  })

  test('one forgotten swap of B or D leaves two or three wrong x-centers', () => {
    const wrong = solves.flatMap(({ scramble, xcenters }) =>
      [...xcenters].flatMap((letter, forgotten) => {
        if (letterToSolve(u2, letter, forgotten) === letter) return []
        const moves = [...xcenters].flatMap((other, index) => wholeAlg(u2, defaultAlg(u2, index === forgotten ? other : letterToSolve(u2, other, index))))
        const state = applyMoves(scrambled(4, scramble), moves)
        return [letterTable(4, 'xcenter').filter((place) => faceOfIndex(4, state.stickers[place]) !== faceOfIndex(4, place)).length]
      }),
    )
    expect(wrong.length).toBeGreaterThan(0)
    expect(wrong.every((count) => count === 2 || count === 3), `${wrong}`).toBe(true)
  })
})

describe.each([
  { type: 'xcenter', sizes: [4, 5], special: 'BD', turned: { "y'": { f: 'r' }, y: { f: 'l' } }, easier: 'HJLNRT', leave: 'FP' },
  { type: 'tcenter', sizes: [5], special: 'AC', turned: { "y'": { S: "M'" } }, easier: 'GIKMQSUVWX', leave: 'EO' },
] as const)('both U2 lessons, $type', ({ type, sizes, special, turned, easier, leave }) => {
  const u2 = findCaseSet(type, 'u2')!
  const { buffer, helper } = methodOf(type, 'u2')
  const ordinary = [...SPEFFZ].filter((letter) => !`${buffer}${helper}${special}`.includes(letter))
  const languages = ['en', 'bg'] as const
  const chapter = (language: string, id: string) => chaptersOf(`${type}/u2`, language).find((one) => one.id === id)!
  const algsOf = (spans: Span[]) => spans.flatMap((span) => (span.kind === 'alg' ? [span.text] : []))
  const solvesPair = (moves: (n: 4 | 5) => Move[], pair: string) => sizes.every((n) => permutesExactly(n, moves(n), [{ type, letters: [buffer, ...pair] }]))
  /** What the advanced way says for each place of a special letter. */
  const advancedOf = (language: string) => {
    const choice = chapter(language, 'special').blocks.find((block) => block.kind === 'choice')!
    const [rows, exceptions] = choice.advanced.flatMap((block) => (block.kind === 'list' ? [block.items] : []))
    const ways = rows.map((spans) => {
      const at = spans.findIndex((span) => span.kind === 'letters')
      const span = spans[at]
      const letter = span.kind === 'letters' ? span.letters : ''
      return { row: at === 0 ? `${letter}*` : `*${letter}`, algs: algsOf(spans) }
    })
    return { choice, ways, exceptions }
  }
  const pairMoves = ([before, between, after]: string[], setup: string) => (n: 4 | 5) => {
    const moves = parseMoves(setup, n)
    return [...parseMoves(before, n), ...moves, ...parseMoves(between, n), ...invert(moves), ...parseMoves(after, n)]
  }

  test.each(languages)('the advanced way solves every pair of a special letter and an ordinary one: %s', (language) => {
    const { ways } = advancedOf(language)
    const [first, second] = special
    expect(ways.map(({ row }) => row)).toEqual([`${first}*`, `*${first}`, `${second}*`, `*${second}`])
    expect(ordinary).toHaveLength(20)
    for (const { row, algs } of ways) {
      expect(algs).toHaveLength(3)
      for (const letter of ordinary) expect(solvesPair(pairMoves(algs, u2.cases[letter]), row.replace('*', letter)), row.replace('*', letter)).toBe(true)
      // The helper has no setup. The basic algs do the pair.
      const withHelper = row.replace('*', helper!)
      expect(solvesPair(pairMoves(algs, ''), withHelper), withHelper).toBe(false)
      expect(solvesPair((n) => memoMoves(u2, withHelper, undefined, n), withHelper), withHelper).toBe(true)
    }
  })

  test.each(languages)('the example of the advanced way, and where the text says that it does not work: %s', (language) => {
    const { choice, ways, exceptions } = advancedOf(language)
    const example = choice.advanced.flatMap((block) => (block.kind === 'text' && block.spans.length === 1 && block.spans[0].kind === 'alg' ? [block.spans[0].text] : []))
    expect(example).toHaveLength(1)
    const intro = choice.advanced.map(spansOf).find((spans) => algsOf(spans).length === 1 && spans.some((span) => span.kind === 'letters' && span.letters.length === 2))!
    const pair = intro.flatMap((span) => (span.kind === 'letters' && span.letters.length === 2 ? [span.letters] : []))[0]
    expect(solvesPair((n) => parseMoves(example[0], n), pair)).toBe(true)
    const way = ways.find(({ row }) => row === `*${pair[1]}`)!
    expect(algsOf(intro)).toEqual([u2.cases[pair[0]]])
    expect(parseMoves(example[0], 5)).toEqual(pairMoves(way.algs, u2.cases[pair[0]])(5))
    const lettersIn = (spans: Span[]) => spans.flatMap((span) => (span.kind === 'letters' ? [span.letters] : []))
    const [first, second] = special
    expect(exceptions.map(lettersIn)).toEqual([[helper], [first + second, second + first]])
    for (const both of [first + second, second + first]) expect(solvesPair((n) => memoMoves(u2, both, undefined, n), both), both).toBe(true)
    // Whoever swaps the letters while memorizing would do another pair.
    const warning = choice.advanced.find((block) => block.kind === 'remark')!
    const remembered = [...pair].map((letter, index) => letterToSolve(u2, letter, index)).join('')
    expect(lettersIn(spansOf(warning))).toEqual([pair, remembered])
    const quoted = spansOf(warning).map((span) => ('text' in span ? span.text : '')).join('')
    expect(quoted).toContain(chapter(language, 'tip-memo').title)
    const wrong = ways.find(({ row }) => row === `*${remembered[1]}`)!
    expect(solvesPair(pairMoves(wrong.algs, u2.cases[pair[0]]), pair)).toBe(false)
  })

  test('the memo rule: every colour gets its letters in order, until all its centers are solved', () => {
    for (const id of ['tracing', 'breaks']) {
      // The rule stands before the example.
      const { blocks } = chapter('en', id)
      const at = blocks.findIndex((block) => block.kind === 'solve')
      expect(at).toBeGreaterThan(0)
      const example = blocks[at]
      if (example.kind !== 'solve') throw new Error('No example')
      const memo = example.pieces!.memo
      const n = u2.size
      const places = letterTable(n, type)
      const { stickers } = applyMoves(solvedCube(n), parseMoves(example.scramble, n))
      const unsolved = [...SPEFFZ].filter((letter, index) => letter !== buffer && faceOfIndex(n, stickers[places[index]]) !== faceOfIndex(n, places[index]))
      const starts = [...memo].filter((letter, index) => memo.indexOf(letter) !== index)
      expect(starts).toHaveLength(id === 'breaks' ? 1 : 0)
      // The letter of a new cycle comes a second time, and ends it.
      if (id === 'breaks') expect(memo.endsWith(starts[0])).toBe(true)
      const inOrder = [...memo].filter((letter, index) => memo.lastIndexOf(letter) === index)
      for (const face of [0, 1, 2, 3, 4, 5]) {
        const ofFace = (letters: string[]) => letters.filter((letter) => Math.floor(SPEFFZ.indexOf(letter) / 4) === face).join('')
        expect(ofFace(inOrder), `${memo} ${face}`).toBe(ofFace(unsolved))
      }
    }
  })

  test('the memo rule, followed as it is written, gives the memo of every example', () => {
    const examples = chaptersOf(`${type}/u2`, 'en').flatMap(({ id, blocks }) =>
      id.startsWith('tip-') ? [] : blocks.flatMap((block) => (block.kind === 'solve' ? [{ scramble: block.scramble, memo: block.pieces!.memo }] : [])),
    )
    expect(examples.length).toBeGreaterThanOrEqual(4)
    for (const { scramble, memo } of examples) {
      const places = letterTable(u2.size, type)
      const faceOf = (letter: string) => faceOfIndex(u2.size, places[SPEFFZ.indexOf(letter)])
      const { stickers } = applyMoves(solvedCube(u2.size), parseMoves(scramble, u2.size))
      const colours = new Map([...SPEFFZ].map((letter, index) => [letter, faceOfIndex(u2.size, stickers[places[index]])]))
      const letters = [...SPEFFZ].filter((letter) => letter !== buffer)
      const isWrong = (letter: string) => colours.get(letter) !== faceOf(letter)
      let inBuffer = colours.get(buffer)!
      let start = ''
      let traced = ''
      const goTo = (letter: string) => {
        traced += letter
        const next = colours.get(letter)!
        colours.set(letter, inBuffer)
        inBuffer = next
      }
      while (letters.some(isWrong) && traced.length < 50) {
        const ofColour = letters.filter((letter) => faceOf(letter) === inBuffer && isWrong(letter))
        // The first place of the new cycle comes before the others of its colour.
        const target = ofColour.includes(start) ? start : ofColour[0]
        if (!target) start = letters.find(isWrong)!
        goTo(target ?? start)
      }
      expect(traced + (traced.length % 2 ? helper : ''), scramble).toBe(memo)
    }
  })

  test('turning the cube makes exactly the setups easier that the tip names', () => {
    const lists = chapter('en', 'tip-turn').blocks.flatMap((block) => (block.kind === 'list' ? [block.items] : []))
    const named = lists[0].map((spans) => spans.flatMap((span) => (span.kind === 'letters' ? [span.letters] : [])).join(''))
    expect(named).toEqual([easier, leave])
    // The slices that are harder to turn: those of the F side alone, or together with r.
    const hard = Object.keys(turned["y'"])[0]
    const uses = (letter: string, family: string) => parseMoves(u2.cases[letter], 5).some((move) => move.family === family)
    expect(ordinary.filter((letter) => uses(letter, hard) && !uses(letter, 'r')).join('')).toBe(easier)
    expect(ordinary.filter((letter) => uses(letter, hard) && uses(letter, 'r')).join('')).toBe(leave)
    for (const [turn, slices] of Object.entries(turned)) {
      for (const letter of easier) {
        const setup = parseMoves(u2.cases[letter], 5).map((move) => {
          const other = (slices as Record<string, string>)[move.family]
          if (!other) return move
          const [to] = parseMoves(other, 5)
          return { ...move, family: to.family, amount: (to.amount === 1 ? move.amount : 4 - move.amount) as Move['amount'] }
        })
        const text = `${turn} ${formatAlg(setup, 5)}`
        expect(checkAlg(u2, letter, text), text).toEqual({ alg: { text, isSetup: true } })
      }
      // r becomes b, or f with the other turn.
      const back = turn === 'y' ? "y'" : 'y'
      for (const n of sizes)
        expect(applyMoves(solvedCube(n), parseMoves(`${turn} ${turn === 'y' ? 'f' : 'b'} ${back}`, n)).stickers).toEqual(applyMoves(solvedCube(n), parseMoves('r', n)).stickers)
    }
  })

  test('the examples of the tip on turning the cube, with the cube turned back', () => {
    const { blocks } = chapter('en', 'tip-turn')
    const [example] = blocks.filter((block) => block.kind === 'case')
    expect(easier).toContain(example.letter)
    // One target on its own, up to the last move: the setup, U2, and the undoing that the text writes out.
    const undo = algsOf(spansOf(blocks[blocks.indexOf(example) + 1]))[0]
    for (const n of sizes) {
      expect(invert(parseMoves(example.setup, n))).toEqual(parseMoves(undo, n))
      const done = applyMoves(solvedCube(n), parseMoves(`${example.setup} U2 ${undo}`, n))
      expect(done.stickers).toEqual(applyMoves(solvedCube(n), wholeAlg(u2, defaultAlg(u2, example.letter), n)).stickers)
      // Where the text sees the buffer and the helper while the cube is turned.
      const held = applyMoves(solvedCube(n), parseMoves("y'", n))
      const seen = type === 'xcenter' ? ['Ufl', 'Ubr'] : ['Uf', 'Ub']
      const at = [buffer, helper!].map((letter) => stickerName(n, type, SPEFFZ[letterTable(n, type).indexOf(held.stickers.indexOf(stickerOfLetter(n, type, letter)))]))
      expect(at).toEqual(seen)
      for (const language of languages) {
        const text = chapter(language, 'tip-turn').blocks.flatMap(spansOf).map((span) => ('text' in span ? span.text : '')).join(' ')
        for (const place of seen) expect(text).toMatch(new RegExp(`\\b${place}\\b`))
      }
      // The place of the example is on the right side now.
      const place = stickerOfLetter(n, type, example.letter)
      expect([place, held.stickers.indexOf(place)].map((index) => faceOfIndex(n, index))).toEqual(['F', 'R'])
    }
    // A whole pair, turned back once.
    const [[pair, ...steps]] = blocks.flatMap((block) => (block.kind === 'list' ? [block.items] : [])).at(-1)!
    if (pair.kind !== 'letters') throw new Error('No pair')
    for (const letter of pair.letters) expect(easier).toContain(letter)
    expect(algsOf(steps)).toHaveLength(4)
    expect([algsOf(steps)[0], algsOf(steps)[3]]).toEqual(["y'", 'y'])
    expect(solvesPair((n) => parseMoves(algsOf(steps).join(' '), n), pair.letters)).toBe(true)
  })

  test.each(languages)('the order is a common one, not a setting, with the reason for the centers: %s', (language) => {
    const text = JSON.stringify(chaptersOf(`${type}/u2`, language))
    expect(text).not.toMatch(/as set in Settings|зададено в Настройки/)
    // The parity alg of the wings moves centers of the U face: without all four white, the colours change.
    const mixed = applyMoves(solvedCube(5), parseMoves('r', 5))
    const colours = (state: typeof mixed) => letterTable(5, type).map((place) => faceOfIndex(5, state.stickers[place]))
    expect(colours(applyMoves(mixed, parseMoves(`r2 ${R2_PARITY}`, 5)))).not.toEqual(colours(mixed))
    expect(isSolved(applyMoves(solvedCube(5), parseMoves(`r2 ${R2_PARITY}`, 5)), type)).toBe(true)
  })
})

describe('the +-center U2 lesson', () => {
  const u2 = findCaseSet('tcenter', 'u2')!
  const chapters = chaptersOf('tcenter/u2', 'en')
  const blocks = chapters.flatMap((chapter) => flatten(chapter.blocks))
  const solves = blocks.flatMap((block) => (block.kind === 'solve' ? [{ scramble: block.scramble, memo: block.pieces?.memo ?? '' }] : []))
  const scrambled = (scramble: string) => applyMoves(solvedCube(5), parseMoves(scramble, 5))
  const adjusted = (memo: string) => [...memo].map((letter, index) => letterToSolve(u2, letter, index)).join('')

  test('the examples are 5x5 +-center memos, traced as it explains', () => {
    for (const block of blocks) if (block.kind === 'solve') expect(block.pieces?.type).toBe('tcenter')
    for (const { scramble, memo } of solves) expect(traceCenters(scrambled(scramble), 'tcenter'), scramble).toBe(memo)
    expect(solves.map(({ memo }) => memo)).toEqual(['AMVCXFOH', 'AHVTBJWN', 'VAHWNJTJ', 'MVEBOXGB', 'ARIUSJVCMWKEGNGHPXHB'])
    // The adjusted letters that the text names.
    expect(adjusted('AMVCXFOH')).toBe('AMVAXFOH')
    expect(adjusted('VAHWNJTJ')).toBe('VCHWNJTJ')
    expect(adjusted('ARIUSJVCMWKEGNGHPXHB')).toBe('ARIUSJVAMWKEGNGHPXHB')
  })

  test('the setups and specials are the ones that the text names', () => {
    const named = { P: "r E r'", I: "S' u S", K: "S d S'", E: "S r S' r'", V: "S' u2 S", U: "D S' u2 S" }
    for (const [letter, setup] of Object.entries(named)) expect(defaultAlg(u2, letter).text, letter).toBe(setup)
    const outsideTips = chapters.filter(({ id }) => !id.startsWith('tip-')).flatMap((chapter) => flatten(chapter.blocks))
    const cases = outsideTips.flatMap((block) => (block.kind === 'case' ? [block] : []))
    expect(cases.map(({ letter }) => letter).join('')).toBe('PAC')
    for (const { letter, setup, alg } of cases) expect(setup || alg, letter).toBe(u2.cases[letter])
    // The D face: V, and one D turn before it for the others.
    for (const letter of 'UWX') expect(u2.cases[letter]).toMatch(/^D2? |^D' /)
  })

  test('the commutators solve the pairs that stand before them', () => {
    const tip = chapters.find(({ id }) => id === 'tip-comms')!
    const items = tip.blocks.flatMap((block) => (block.kind === 'list' ? block.items : []))
    expect(items).toHaveLength(2)
    for (const [pair, , alg] of items) {
      if (pair.kind !== 'letters' || alg.kind !== 'alg') throw new Error('Not a pair and an alg')
      const cycle: Cycle[] = [{ type: 'tcenter', letters: [...`D${pair.letters}`] }]
      expect(permutesExactly(5, parseMoves(alg.text, 5), cycle), alg.text).toBe(true)
      expect(permutesExactly(5, memoMoves(u2, pair.letters), cycle), pair.letters).toBe(true)
    }
    // The algs of A and C without the U2 at the end.
    expect(items.map(([pair, , alg]) => [pair, alg].map((span) => (span.kind === 'letters' ? span.letters : 'text' in span ? span.text : '')))).toEqual(
      ['A', 'C'].map((letter) => [`${letter}B`, u2.cases[letter].replace(/ U2$/, '')]),
    )
  })

  test('the slices that the parity chapter names move those +-centers', () => {
    const moved = (move: string) => SPEFFZ.split('').filter((letter) => letterAt(applyMoves(solvedCube(5), parseMoves(move, 5)), 'tcenter', letter) !== letter)
    expect(moved('r2').map((letter) => stickerName(5, 'tcenter', letter)).sort()).toEqual(['Br', 'Dr', 'Fr', 'Ur'])
    expect(moved('M2').map((letter) => stickerName(5, 'tcenter', letter)).sort()).toEqual(['Bd', 'Bu', 'Db', 'Df', 'Fd', 'Fu', 'Ub', 'Uf'])
  })

  test('one forgotten swap of A or C leaves two or three wrong +-centers', () => {
    const wrong = solves.flatMap(({ scramble, memo }) =>
      [...memo].flatMap((letter, forgotten) => {
        if (letterToSolve(u2, letter, forgotten) === letter) return []
        const moves = [...memo].flatMap((other, index) => wholeAlg(u2, defaultAlg(u2, index === forgotten ? other : letterToSolve(u2, other, index))))
        const state = applyMoves(scrambled(scramble), moves)
        return [letterTable(5, 'tcenter').filter((place) => faceOfIndex(5, state.stickers[place]) !== faceOfIndex(5, place)).length]
      }),
    )
    expect(wrong.length).toBeGreaterThan(0)
    expect(wrong.every((count) => count === 2 || count === 3), `${wrong}`).toBe(true)
  })
})

describe('the r2 wing lesson', () => {
  const r2 = findCaseSet('wing', 'r2')!
  const m2 = findCaseSet('edge', 'm2')!
  const chapters = chaptersOf('wing/r2', 'en')
  const blocks = chapters.flatMap((chapter) => flatten(chapter.blocks))
  const solves = blocks.flatMap((block) => (block.kind === 'solve' ? [{ scramble: block.scramble, memo: block.pieces?.memo ?? '' }] : []))
  const scrambled = (n: 4 | 5, scramble: string) => applyMoves(solvedCube(n), parseMoves(scramble, n))
  const adjusted = (memo: string) => [...memo].map((letter, index) => letterToSolve(r2, letter, index)).join('')
  const algTexts = (chapter: string) =>
    flatten(chapters.find(({ id }) => id === chapter)!.blocks)
      .flatMap(spansOf)
      .flatMap((span) => (span.kind === 'alg' ? [span.text] : []))

  test('the examples are wing memos, traced as it explains on 4x4 and 5x5, with the centers solved', () => {
    for (const block of blocks) if (block.kind === 'solve') expect(block.pieces?.type).toBe('wing')
    for (const { scramble, memo } of solves)
      for (const n of [4, 5] as const) {
        const state = scrambled(n, scramble)
        expect(traceWings(state), `${n} ${scramble}`).toBe(memo)
        // Only the wings are scrambled: they come after the centers.
        for (const type of PIECE_TYPES[n]) if (type !== 'wing') expect(isSolved(state, type), `${n} ${type}`).toBe(true)
      }
    expect(solves.map(({ memo }) => memo)).toEqual(['JBMI', 'GIRVSEDP', 'GPAOJA', 'JXN', 'QEOLBPGTVMHJW'])
    // The adjusted letters that the text names.
    expect(adjusted('JBMI')).toBe('JBMS')
    expect(adjusted('GIRVSEDP')).toBe('GSRVSEDP')
    // The odd ones end with the parity alg.
    expect(solves.filter(({ memo }) => memo.length % 2 === 1).map(({ memo }) => memo)).toEqual(['JXN', 'QEOLBPGTVMHJW'])
  })

  test('the two places of orange and yellow that the tracing chapter names', () => {
    const faces = (letter: string) => pieceStickers(4, stickerOfLetter(4, 'wing', letter)).map((position) => faceOfIndex(4, position))
    // The sticker with the letter first.
    expect([stickerName(4, 'wing', 'G'), ...faces('G')]).toEqual(['LDb', 'L', 'D'])
    expect([stickerName(4, 'wing', 'X'), ...faces('X')]).toEqual(['DLf', 'D', 'L'])
  })

  test('the setups are the ones that the text names', () => {
    const named = { J: "U R U'", L: "U' L' U", M: "B' R B", B: "R U R' U'", Q: "U R' U' B' R2 B" }
    for (const [letter, setup] of Object.entries(named)) expect(defaultAlg(r2, letter).text, letter).toBe(setup)
    const length = (letter: string) => parseMoves(r2.cases[letter], 4).length
    const setups = Object.keys(r2.cases).filter((letter) => !'AIS'.includes(letter))
    expect(setups.filter((letter) => length(letter) === 3).join('')).toBe('EFGJLMOPRTVX')
    expect(setups.filter((letter) => length(letter) === 4).join('')).toBe('BDHN')
    expect(setups.filter((letter) => length(letter) === 6).join('')).toBe('Q')
    expect(setups.filter((letter) => length(letter) === 7).join('')).toBe('CKW')
    // The three-move ones are those of M2.
    for (const letter of 'EFGJLMOPRTVX') expect(r2.cases[letter], letter).toBe(m2.cases[letter])
    // The turns that bring the other three to Q first.
    const list = chapters.find(({ id }) => id === 'setups')!.blocks.filter((block) => block.kind === 'list').at(-1)!
    const first = list.items.map(([target, , move]) => [target.kind === 'letters' && target.letters, move.kind === 'alg' && move.text])
    expect(first).toEqual([['C', "l'"], ['W', 'l'], ['K', 'l2']])
    for (const [letter, move] of first) expect(r2.cases[letter as string]).toBe(`${move} ${r2.cases.Q}`)
    for (const letter of 'CQWK') expect(stickerName(4, 'wing', letter).endsWith('l'), letter).toBe(true)
    const cases = blocks.flatMap((block) => (block.kind === 'case' ? [block] : []))
    for (const { letter, setup, alg } of cases) expect(setup || alg, letter).toBe(r2.cases[letter])
  })

  test('the commutators solve the pairs that stand before them', () => {
    const tip = chapters.find(({ id }) => id === 'tip-comms')!
    const items = tip.blocks.flatMap((block) => (block.kind === 'list' ? block.items : []))
    expect(items).toHaveLength(2)
    for (const [pair, , alg] of items) {
      if (pair.kind !== 'letters' || alg.kind !== 'alg') throw new Error('Not a pair and an alg')
      for (const n of [4, 5] as const) {
        const cycle: Cycle[] = [{ type: 'wing', letters: [...`U${pair.letters}`] }]
        expect(permutesExactly(n, parseMoves(alg.text, n), cycle), alg.text).toBe(true)
        expect(permutesExactly(n, memoMoves(r2, pair.letters, undefined, n), cycle), pair.letters).toBe(true)
      }
    }
  })

  test('parity: r2 alone would leave DFr and UBr swapped, the parity alg solves them, and its other form is the same', () => {
    const { scramble, memo } = solves[3]
    for (const n of [4, 5] as const) {
      const done = applyMoves(scrambled(n, scramble), [...memoMoves(r2, memo, undefined, n), ...parseMoves('r2', n)])
      expect([...SPEFFZ].filter((letter) => letterAt(done, 'wing', letter) !== letter)).toEqual(['A', 'U'])
      expect(isSolved(done, 'xcenter')).toBe(true)
      const other = algTexts('tip-algs').at(-1)!
      expect(other).not.toContain('x')
      expect(applyMoves(solvedCube(n), parseMoves(R2_PARITY, n)).stickers).toEqual(applyMoves(solvedCube(n), parseMoves(other, n)).stickers)
    }
    expect(algTexts('parity')).toEqual(['r2', 'r', R2_PARITY, 'r2'])
  })

  test('one forgotten swap of I or S leaves exactly three wrong wings', () => {
    const wrong = solves.flatMap(({ scramble, memo }) =>
      [...memo].flatMap((letter, forgotten) => {
        if (letterToSolve(r2, letter, forgotten) === letter) return []
        const moves = [...memo].flatMap((other, index) => wholeAlg(r2, defaultAlg(r2, index === forgotten ? other : letterToSolve(r2, other, index))))
        const parity = memo.length % 2 === 1 ? parseMoves(R2_PARITY, 4) : []
        const state = applyMoves(scrambled(4, scramble), [...moves, ...parity])
        return [[...SPEFFZ].filter((place) => letterAt(state, 'wing', place) !== place).length]
      }),
    )
    expect(wrong.length).toBeGreaterThan(0)
    expect(wrong.every((count) => count === 3), `${wrong}`).toBe(true)
  })
})
