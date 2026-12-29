// What the pictures of an alg show, step by step. Every state comes from the cube model, by doing the alg.
import {
  applyMoves, expand, formatAlg, invert, invertNodes, letterOfSticker, methodOf, parseAlg, parseMoves, solvedCube, stickerOfLetter,
  turnOf, type AlgNode, type CubeSize, type CubeState, type Move,
} from '../cube'
import { faceOfIndex, pieceStickers, stickersOf } from '../cube/geometry.ts'
import { wholeAlg, type CaseAlg, type CaseSet } from '../methods/cases.ts'
import { J_PERM } from '../methods/threeStyle.ts'

/** From one sticker place to another; `both` for two pieces that change places. */
export type ArrowEnds = { from: number; to: number; both?: boolean }
/** A piece that turns in its place. */
export type Mark = { place: number; turn: 'flip' | 'cw' | 'ccw' }

/** What a text says; `at` are the sticker places that it names, in order. */
export type Caption =
  | { text: 'belongs' | 'comes' | 'swap' | 'others' | 'solved' | 'cycle' | 'flip' | 'cw' | 'ccw'; at: number[] }
  | { text: 'centers' }
  | { text: 'stays'; layer: string }
  | { text: 'solvedAfter'; layer: string; at: number[] }

export type StepKind =
  | 'start' | 'setup' | 'swap' | 'undoSetup' | 'a' | 'b' | 'undoA' | 'undoB' | 'before' | 'after'
  /** Moves before or after the commutator, such as the `r2`. */
  | 'extra'

export type AlgStep = {
  kind: StepKind
  /** The moves that led here, in the stored form. Empty at the start. */
  moves: string
  /** For a swap alg that everybody knows by its name. */
  name?: string
  state: CubeState
  arrows: ArrowEnds[]
  marks: Mark[]
  captions: Caption[]
}

export type AlgPicture = {
  kind: 'setup' | 'commutator' | 'whole'
  size: CubeSize
  steps: AlgStep[]
  /** Which stickers are in colour, by where they are and where they belong. All others are grey. */
  isColoured: (place: number, home: number) => boolean
  /** The sticker places with a letter. */
  lettered: ReadonlySet<number>
  /** The stickers with an outline, by where they belong: the piece that the alg solves. */
  outlined: ReadonlySet<number>
  /** One sticker of every piece that the texts follow, by where it belongs. */
  followed: readonly number[]
}

type Part = { kind: StepKind; nodes: AlgNode[]; name?: string; effect?: AlgNode[] }

const isCenter = (n: CubeSize, place: number) => pieceStickers(n, place).length === 1
const isSamePiece = (n: CubeSize, a: number, b: number) => pieceStickers(n, a).includes(b)

/** Where the moves bring the sticker from every place. */
function destinations(n: CubeSize, moves: readonly Move[]): number[] {
  const goes: number[] = []
  applyMoves(solvedCube(n), moves).stickers.forEach((from, to) => (goes[from] = to))
  return goes
}

/** One place of every piece that moves, cycle after cycle, starting with `first`. Centers only if nothing else moves. */
function movedPlaces(n: CubeSize, moves: readonly Move[], first: readonly number[] = []): number[] {
  const goes = destinations(n, moves)
  const starts = [...first, ...goes.keys()].filter((place) => goes[place] !== place && letterOfSticker(n, place))
  const find = (centers: boolean) => {
    const seen = new Set<number>()
    const places: number[] = []
    for (const start of starts.filter((place) => isCenter(n, place) === centers)) {
      for (let place = start; !seen.has(place); place = goes[place]) {
        pieceStickers(n, place).forEach((side) => seen.add(side))
        places.push(place)
      }
    }
    return places
  }
  const pieces = find(false)
  return pieces.length > 0 ? pieces : find(true)
}

function effectOn(n: CubeSize, moves: readonly Move[], places: readonly number[]) {
  const goes = destinations(n, moves)
  const arrows: ArrowEnds[] = []
  const marks: Mark[] = []
  for (const from of places) {
    const to = goes[from]
    const sides = pieceStickers(n, from)
    if (to === from) continue
    // The sides are listed clockwise.
    if (sides.includes(to)) marks.push({ place: from, turn: sides.length === 2 ? 'flip' : sides[1] === to ? 'cw' : 'ccw' })
    else if (goes[to] !== from) arrows.push({ from, to })
    else if (!arrows.some((arrow) => arrow.from === to)) arrows.push({ from, to, both: true })
  }
  return { arrows, marks }
}

function effectCaptions(arrows: readonly ArrowEnds[], marks: readonly Mark[]): Caption[] {
  const turned = (['flip', 'cw', 'ccw'] as const).flatMap((turn): Caption[] => {
    const at = marks.filter((mark) => mark.turn === turn).map(({ place }) => place)
    return at.length > 0 ? [{ text: turn, at }] : []
  })
  const swaps = arrows.filter(({ both }) => both).map(({ from, to }): Caption => ({ text: 'swap', at: [from, to] }))
  const cycles: Caption[] = []
  let at: number[] = []
  for (const { from, to } of arrows.filter(({ both }) => !both)) {
    at.push(from)
    if (to !== at[0]) continue
    cycles.push({ text: 'cycle', at: [...at, to] })
    at = []
  }
  return [...swaps, ...cycles, ...turned]
}

/** `null` if the alg is not one commutator, with or without setups and other moves around it. */
function commutatorParts(nodes: readonly AlgNode[]): Part[] | null {
  const brackets = nodes.filter((node) => node.type !== 'move')
  const [bracket] = brackets
  if (brackets.length !== 1 || bracket.times !== 1) return null
  const index = nodes.indexOf(bracket)
  const around = (some: AlgNode[]): Part[] => (some.length > 0 ? [{ kind: 'extra', nodes: some }] : [])
  let inner: Part[] | null
  if (bracket.type === 'group') inner = commutatorParts(bracket.nodes)
  else if (bracket.type === 'commutator') {
    const { a, b } = bracket
    inner = [
      { kind: 'a', nodes: a },
      { kind: 'b', nodes: b },
      { kind: 'undoA', nodes: invertNodes(a) },
      { kind: 'undoB', nodes: invertNodes(b) },
    ]
  } else {
    const parts = commutatorParts(bracket.b)
    inner = parts && [{ kind: 'setup', nodes: bracket.a }, ...parts, { kind: 'undoSetup', nodes: invertNodes(bracket.a) }]
  }
  if (!inner) return null
  // The arrows are for the whole bracket, with its setups.
  const [first, ...rest] = inner.map((part) => ({ ...part, effect: undefined }))
  return [...around(nodes.slice(0, index)), { ...first, effect: [bracket] }, ...rest, ...around(nodes.slice(index + 1))]
}

const OTHER_J_PERM = "R' U2 R U R' U2 L U' R U L'"
function swapName(set: CaseSet, moves: string) {
  if (moves === set.swap?.alg) return set.swap.name
  return moves === J_PERM || moves === OTHER_J_PERM ? 'J-perm' : undefined
}

const isSwapSet = ({ swap }: CaseSet) => swap !== undefined && !swap.isInterchange

/** `null` if the alg is not a setup around moves that swap the stickers `a` and `b`, wherever these are after it. */
function setupParts(set: CaseSet, nodes: readonly AlgNode[], start: CubeState, a: number, b: number): Part[] | null {
  const [node] = nodes
  if (!isSwapSet(set) || nodes.length !== 1 || node.type !== 'conjugate' || node.times !== 1) return null
  const before = applyMoves(start, expand(node.a))
  const after = applyMoves(before, expand(node.b))
  const [from, to] = [before, after].map(({ stickers }) => [stickers.indexOf(a), stickers.indexOf(b)])
  if (from[0] !== to[1] || from[1] !== to[0]) return null
  return [
    { kind: 'setup', nodes: node.a },
    { kind: 'swap', nodes: node.b, name: swapName(set, formatAlg(node.b, set.size)) },
    { kind: 'undoSetup', nodes: invertNodes(node.a) },
  ]
}

function algNodes({ swap, size }: CaseSet, { text, isSetup }: CaseAlg): AlgNode[] {
  const a = parseAlg(text, size)
  if (!isSetup || !swap) return a
  const b = parseAlg(swap.alg, size)
  return a.length > 0 ? [{ type: swap.isInterchange ? 'commutator' : 'conjugate', a, b, times: 1 }] : b
}

function swapPieces(n: CubeSize, a: number, b: number): CubeState {
  const stickers = solvedCube(n).stickers.slice()
  const others = pieceStickers(n, b)
  pieceStickers(n, a).forEach((sticker, side) => {
    stickers[sticker] = others[side]
    stickers[others[side]] = sticker
  })
  return { n, stickers }
}

/** The centers in the layer that stays half turned. */
function layerCenters(n: CubeSize, leaves: string): number[] {
  const { axis, layers } = turnOf(n, parseMoves(leaves, n)[0])
  return stickersOf(n).flatMap(({ index, piece }) => (isCenter(n, index) && layers.includes((n + 1 - piece[axis]) / 2) ? [index] : []))
}

/** The alg of a target or a pair, `null` if it does nothing. */
export function caseSteps(set: CaseSet, letters: string, alg: CaseAlg): AlgPicture | null {
  const n = set.size
  const moves = wholeAlg(set, alg)
  if (moves.length === 0) return null
  const sticker = (letter: string) => stickerOfLetter(n, set.type, letter)
  const buffer = sticker(methodOf(set.type, set.method).buffer)
  const targets = [...letters].map(sticker)
  const [target] = targets
  const isSwap = isSwapSet(set)
  const start = isSwap ? swapPieces(n, buffer, target) : applyMoves(solvedCube(n), invert(moves))

  const nodes = algNodes(set, alg)
  let parts = commutatorParts(nodes)
  const bracket = parts?.find(({ effect }) => effect)?.effect
  const bracketMoves = bracket && expand(bracket)
  const cycled = bracketMoves ? movedPlaces(n, bracketMoves, [buffer, ...targets]) : []
  const cycledEffect = effectOn(n, bracketMoves ?? [], cycled)
  // Another commutator, that does more than one cycle or two turned pieces, is not shown in parts.
  if (cycledEffect.arrows.length !== 3 && cycledEffect.marks.length !== 2) parts = null
  const isCommutator = parts !== null
  parts ??= setupParts(set, nodes, start, buffer, target) ?? [{ kind: 'after', nodes }]
  const kind = isCommutator ? 'commutator' : parts.length > 1 ? 'setup' : 'whole'

  const places = isSwap ? [buffer, target] : movedPlaces(n, moves, [buffer, ...targets])
  const whole = kind === 'whole' ? effectOn(n, moves, places) : { arrows: [], marks: [] }
  const belongs: Caption = { text: 'belongs', at: [buffer, target] }
  const steps: AlgStep[] = [
    { kind: kind === 'whole' ? 'before' : 'start', moves: '', state: start, ...whole, captions: isSwap ? [belongs] : effectCaptions(whole.arrows, whole.marks) },
  ]
  const lettered = new Set([buffer, ...targets, ...(kind === 'whole' ? places : [])])
  for (const { from, to } of whole.arrows) lettered.add(from).add(to)
  const homes = isSwap ? [target, buffer] : places.map((place) => start.stickers[place])

  for (const { kind: step, nodes: some, name, effect } of parts) {
    const before = steps.at(-1)!
    if (effect) {
      Object.assign(before, cycledEffect)
      before.captions.push(...effectCaptions(cycledEffect.arrows, cycledEffect.marks))
      cycled.forEach((place) => lettered.add(place))
      for (const place of cycled) {
        const home = before.state.stickers[place]
        if (!homes.some((other) => isSamePiece(n, other, home))) homes.push(home)
      }
    }
    const state = applyMoves(before.state, expand(some))
    const captions: Caption[] = []
    if (kind === 'setup') {
      const place = state.stickers.indexOf(buffer)
      if (step === 'setup') {
        captions.push({ text: 'comes', at: [target, place] })
        lettered.add(place)
      }
      if (step === 'swap') captions.push({ text: 'swap', at: [target, buffer].map((home) => before.state.stickers.indexOf(home)) })
    }
    if (isSwap && !set.leaves && (step === 'swap' || step === 'after')) {
      const [, { type, letters: others }] = set.effect(letters)
      captions.push({ text: 'others', at: others.map((letter) => stickerOfLetter(n, type, letter)) })
    }
    steps.push({ kind: step, moves: formatAlg(some, n), name, state, arrows: [], marks: [], captions })
  }

  const last = steps.at(-1)!
  if (isSwap) {
    const place = last.state.stickers.indexOf(target)
    const layer = set.leaves?.replace('2', '')
    if (layer && place !== target) last.captions.unshift({ text: 'solvedAfter', layer, at: [target, place] })
    else last.captions.unshift({ text: 'solved', at: [target] }, ...(layer ? [{ text: 'stays' as const, layer }] : []))
  }
  const coloured = new Set([...homes.flatMap((home) => pieceStickers(n, home)), ...(set.leaves ? layerCenters(n, set.leaves) : [])])
  return { kind, size: n, steps, isColoured: (_, home) => coloured.has(home), lettered, outlined: new Set(pieceStickers(n, start.stickers[buffer])), followed: homes }
}

/** The most pieces in the pictures of an alg that is not for a target. */
const MAX_PIECES = 4

/** An alg that is not for a target, such as one for parity: before and after. `null` if it moves too many pieces. */
export function wholeSteps(n: CubeSize, alg: string): AlgPicture | null {
  const moves = parseMoves(alg, n)
  const places = movedPlaces(n, moves)
  if (places.length === 0 || places.length > MAX_PIECES) return null
  const start = applyMoves(solvedCube(n), invert(moves))
  const { arrows, marks } = effectOn(n, moves, places)
  const homes = places.map((place) => start.stickers[place])
  const coloured = new Set(homes.flatMap((home) => pieceStickers(n, home)))
  // Centers of one colour are the same: only the places whose colour changes.
  const centers = new Set([...start.stickers.keys()].filter((place) => isCenter(n, place) && faceOfIndex(n, place) !== faceOfIndex(n, start.stickers[place])))
  const captions = effectCaptions(arrows, marks)
  // In an alg for centers, they are the pieces that the arrows show.
  if (centers.size > 0 && !isCenter(n, places[0])) captions.push({ text: 'centers' })
  return {
    kind: 'whole',
    size: n,
    steps: [
      { kind: 'before', moves: '', state: start, arrows, marks, captions },
      { kind: 'after', moves: formatAlg(parseAlg(alg, n), n), state: applyMoves(start, moves), arrows: [], marks: [], captions: [] },
    ],
    isColoured: (place, home) => coloured.has(home) || centers.has(place),
    lettered: new Set(places),
    outlined: new Set(),
    followed: homes,
  }
}

/** An alg that stands alone in the lesson of `set`: its swap alg is shown as it solves the helper. */
export const loneAlgSteps = (set: CaseSet, alg: string) =>
  isSwapSet(set) && alg === set.swap?.alg
    ? caseSteps(set, methodOf(set.type, set.method).helper!, { text: alg, isSetup: false })
    : wholeSteps(set.size, alg)
