// Alg notation: parsing, formatting, and operations that need no cube state.
import type { Amount, Axis, CubeSize, Turn } from './geometry.ts'

/**
 * One turn. `family` is the notation without the amount:
 * `R` outer layer · `Rw`, `3Rw` wide · `r` (or `2R`) single inner slice, as blind solvers write it ·
 * `3R` third layer · `M E S` middle layer · `x y z` rotations. On 3x3, `r` means `Rw`.
 */
export type Move = { type: 'move'; family: string; amount: Amount }
export type AlgNode =
  | Move
  | { type: 'group'; nodes: AlgNode[]; times: number }
  | { type: 'commutator' | 'conjugate'; a: AlgNode[]; b: AlgNode[]; times: number }

export type AlgErrorCode =
  | 'unexpected-character'
  | 'invalid-amount'
  | 'move-not-on-this-cube'
  | 'ambiguous-move'
  | 'unclosed-bracket'
  | 'unmatched-bracket'
  | 'missing-separator'
  | 'empty-part'
  | 'too-long'

/** Carries a code and position instead of text, so the UI can translate it. */
export class AlgError extends Error {
  readonly code: AlgErrorCode
  /** Zero-based position in the input. */
  readonly position: number

  constructor(code: AlgErrorCode, position: number) {
    super(`${code} at ${position}`)
    this.name = 'AlgError'
    this.code = code
    this.position = position
  }
}

const MAX_MOVES = 2000
const MAX_DEPTH = 50
const MOVE = /(\d*)([UDLRFB]w?|[udlrfb]|[MESxyz])/y
const AMOUNT = /(\d*)(')?(\d*)/y

const FACE_AXIS: Record<string, { axis: Axis; positive: boolean }> = {
  R: { axis: 0, positive: true },
  L: { axis: 0, positive: false },
  U: { axis: 1, positive: true },
  D: { axis: 1, positive: false },
  F: { axis: 2, positive: true },
  B: { axis: 2, positive: false },
}
/** Middle slices and rotations turn like one of the faces. */
const LIKE_FACE: Record<string, string> = { M: 'L', E: 'D', S: 'F', x: 'R', y: 'U', z: 'F' }

const inverseAmount = (amount: Amount) => (4 - amount) as Amount
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

/** The layers a move family turns, counted from its own face, or `null` if the cube has no such move. */
function layersOf(n: CubeSize, family: string): { face: string; layers: number[] } | null {
  if ('xyz'.includes(family)) return { face: LIKE_FACE[family], layers: range(1, n) }
  if ('MES'.includes(family)) return n % 2 ? { face: LIKE_FACE[family], layers: [(n + 1) / 2] } : null

  const [, digits, letter, wide] = /^(\d*)([a-zA-Z])(w?)$/.exec(family)!
  const face = letter.toUpperCase()
  if (letter !== face) return { face, layers: n === 3 ? [1, 2] : [2] }
  const depth = digits ? Number(digits) : wide ? 2 : 1
  if (depth < 1 || depth >= n || (wide && depth < 2)) return null
  return { face, layers: wide ? range(1, depth) : [depth] }
}

export function turnOf(n: CubeSize, move: Move): Turn {
  const found = layersOf(n, move.family)
  if (!found) throw new AlgError('move-not-on-this-cube', 0)
  const { axis, positive } = FACE_AXIS[found.face]
  return positive
    ? { axis, layers: found.layers, amount: move.amount }
    : { axis, layers: found.layers.map((layer) => n + 1 - layer).reverse(), amount: inverseAmount(move.amount) }
}

/**
 * Parses an alg for the given cube. Accepts `R2'`, `(R U)3`, `[A, B]`, `[A: B]` (or `;`), nesting,
 * and typographic apostrophes.
 */
export function parseAlg(text: string, n: CubeSize): AlgNode[] {
  // One character for one, so error positions still match the input.
  const input = text.replace(/[’‘′´`]/g, "'")
  let position = 0
  let depth = 0
  const fail = (code: AlgErrorCode, at = position): never => {
    throw new AlgError(code, at)
  }

  /** Reads the number and prime after a move or bracket. */
  const readTimes = () => {
    const start = position
    AMOUNT.lastIndex = position
    const [match, before, prime, after] = AMOUNT.exec(input)!
    const digits = before || after
    const times = digits ? Number(digits) : 1
    if ((before && after) || times < 1) fail('invalid-amount')
    position += match.length
    return { times, inverted: !!prime, start }
  }

  const readMove = (): Move => {
    const start = position
    MOVE.lastIndex = position
    const match = MOVE.exec(input)
    if (!match) return fail('unexpected-character')
    const [family, digits, letters] = match
    // `3r` is a wide move to some people and a single slice to others.
    if (digits && /[udlrfb]/.test(letters)) fail('ambiguous-move', start)
    if (digits && /[MESxyz]/.test(letters)) fail('unexpected-character', start)
    if (!layersOf(n, family)) fail('move-not-on-this-cube', start)
    position += family.length
    const { times, inverted, start: amountStart } = readTimes()
    if (times > 3) fail('invalid-amount', amountStart)
    // In `U'3Rw` or `R3Rw` the number may belong to either move. `R2R` can only mean `R2 R`.
    const numberIsLast = /['3]\d*$/.test(input.slice(amountStart, position)) && /\d/.test(input[position - 1])
    if (numberIsLast && /[UDLRFB]/.test(input[position] ?? '')) fail('ambiguous-move', position - 1)
    return { type: 'move', family, amount: inverted ? inverseAmount(times as Amount) : (times as Amount) }
  }

  const readBracket = (): AlgNode => {
    const open = position
    if (++depth > MAX_DEPTH) fail('too-long')
    /** Checks that `character` comes next, and steps over it. */
    const take = (characters: string, otherwise: AlgErrorCode) => {
      const next = input[position]
      if (next === undefined) return fail('unclosed-bracket', open)
      if (!characters.includes(next)) return fail(')]'.includes(next) ? 'unmatched-bracket' : otherwise)
      position++
      return next
    }

    const round = input[position++] === '('
    const a = readNodes()
    let node: AlgNode
    if (round) {
      take(')', 'unexpected-character')
      // Would also slip past the length limit, whatever its repeat count.
      if (!a.length) fail('empty-part', position - 1)
      node = { type: 'group', nodes: a, times: 1 }
    } else {
      // `[A]` closes correctly but lacks its second part.
      if (input[position] === ']') fail('missing-separator')
      const separator = take(',:;', 'missing-separator')
      if (!a.length) fail('empty-part', position - 1)
      const b = readNodes()
      take(']', 'unexpected-character')
      if (!b.length) fail('empty-part', position - 1)
      node = { type: separator === ',' ? 'commutator' : 'conjugate', a, b, times: 1 }
    }
    depth--
    const { times, inverted } = readTimes()
    return { ...(inverted ? invertNode(node) : node), times } as AlgNode
  }

  const readNodes = (): AlgNode[] => {
    const nodes: AlgNode[] = []
    for (;;) {
      while (/\s/.test(input[position] ?? '')) position++
      const next = input[position]
      if (next === undefined || ')],:;'.includes(next)) return nodes
      nodes.push(next === '(' || next === '[' ? readBracket() : readMove())
    }
  }

  const nodes = readNodes()
  if (position < input.length) fail(')]'.includes(input[position]) ? 'unmatched-bracket' : 'unexpected-character')
  if (expandedLength(nodes) > MAX_MOVES) fail('too-long', 0)
  return nodes
}

function expandedLength(nodes: readonly AlgNode[]): number {
  return nodes.reduce((sum, node) => {
    if (node.type === 'move') return sum + 1
    if (node.type === 'group') return sum + node.times * expandedLength(node.nodes)
    const a = expandedLength(node.a)
    const b = expandedLength(node.b)
    return sum + node.times * (node.type === 'commutator' ? 2 * a + 2 * b : 2 * a + b)
  }, 0)
}

const invertMove = (move: Move): Move => ({ ...move, amount: inverseAmount(move.amount) })

function invertNode(node: AlgNode): AlgNode {
  if (node.type === 'move') return invertMove(node)
  if (node.type === 'group') return { ...node, nodes: invertNodes(node.nodes) }
  // [A, B]' = [B, A] and [A: B]' = [A: B']
  if (node.type === 'commutator') return { ...node, a: node.b, b: node.a }
  return { ...node, b: invertNodes(node.b) }
}

/** The inverse, keeping brackets. */
export const invertNodes = (nodes: readonly AlgNode[]): AlgNode[] => nodes.map(invertNode).reverse()

/** Writes out brackets and repetitions as plain moves. */
export function expand(nodes: readonly AlgNode[]): Move[] {
  return nodes.flatMap((node) => {
    if (node.type === 'move') return [node]
    let once: Move[]
    if (node.type === 'group') {
      once = expand(node.nodes)
    } else {
      const a = expand(node.a)
      const b = expand(node.b)
      once = [...a, ...b, ...invert(a), ...(node.type === 'commutator' ? invert(b) : [])]
    }
    return Array.from({ length: node.times }, () => once).flat()
  })
}

/** Parses and expands in one step. */
export const parseMoves = (text: string, n: CubeSize) => expand(parseAlg(text, n))

export const invert = (moves: readonly Move[]): Move[] => moves.map(invertMove).reverse()

/** Merges and cancels moves, also across parallel layers (`U D U'` becomes `D`). Never reorders others. */
export function simplify(moves: readonly Move[], n: CubeSize): Move[] {
  const axisOf = (move: Move) => turnOf(n, move).axis
  // Compares what turns, not the name: `2R`, `r` and, from the other side on 4x4, `3L`.
  const layers = (move: Move) => turnOf(n, move).layers.join()
  const isPositive = (move: Move) => turnOf(n, { ...move, amount: 1 }).amount === 1
  const result: Move[] = []
  for (const move of moves) {
    let i = result.length - 1
    while (i >= 0 && axisOf(result[i]) === axisOf(move) && layers(result[i]) !== layers(move)) i--
    if (i < 0 || axisOf(result[i]) !== axisOf(move)) {
      result.push(move)
      continue
    }
    const added = isPositive(result[i]) === isPositive(move) ? move.amount : inverseAmount(move.amount)
    const amount = (result[i].amount + added) % 4
    if (amount) result[i] = { ...result[i], amount: amount as Amount }
    else result.splice(i, 1)
  }
  return result
}

const MIRRORS: Record<'M' | 'S', { swap: Record<string, string>; unchanged: string }> = {
  M: { swap: { L: 'R', R: 'L', l: 'r', r: 'l' }, unchanged: 'Mx' },
  S: { swap: { F: 'B', B: 'F', f: 'b', b: 'f' }, unchanged: 'Sz' },
}

/** `M` swaps left and right, `S` swaps front and back. */
export function mirror(moves: readonly Move[], plane: 'M' | 'S'): Move[] {
  const { swap, unchanged } = MIRRORS[plane]
  return moves.map((move) => {
    if (unchanged.includes(move.family)) return move
    const family = move.family.replace(/[UDLRFBudlrfb]/, (letter) => swap[letter] ?? letter)
    return { ...move, family, amount: inverseAmount(move.amount) }
  })
}

/** Rotations are free. HTM counts a middle slice on 3x3 as two turns; every other move is one. */
export function countMoves(moves: readonly Move[], n: CubeSize, metric: 'STM' | 'HTM' = 'STM'): number {
  return moves.reduce((sum, move) => {
    if ('xyz'.includes(move.family)) return sum
    return sum + (metric === 'HTM' && n === 3 && turnOf(n, move).layers.join() === '2' ? 2 : 1)
  }, 0)
}

export type SliceStyle = 'r' | '2R'

function formatFamily(family: string, n: CubeSize, slices: SliceStyle) {
  if (n === 3) return family
  if (slices === '2R' && /^[udlrfb]$/.test(family)) return `2${family.toUpperCase()}`
  if (slices === 'r' && /^2[UDLRFB]$/.test(family)) return family[1].toLowerCase()
  return family
}

/** Formats moves or parsed nodes. `slices` picks how the inner slices of big cubes are written. */
export function formatAlg(nodes: readonly AlgNode[], n: CubeSize, slices: SliceStyle = 'r'): string {
  const list = (part: readonly AlgNode[]) => formatAlg(part, n, slices)
  const suffix = { 1: '', 2: '2', 3: "'" }
  return nodes
    .map((node) => {
      if (node.type === 'move') return formatFamily(node.family, n, slices) + suffix[node.amount]
      const times = node.times === 1 ? '' : node.times
      if (node.type === 'group') return `(${list(node.nodes)})${times}`
      return `[${list(node.a)}${node.type === 'commutator' ? ',' : ':'} ${list(node.b)}]${times}`
    })
    .join(' ')
}

/**
 * An alg as the user sees it: the inner slices of big cubes in the chosen style. Display only: stored algs keep their
 * form. On 3x3, where `r` is a wide move, and for text that is not an alg, the text stays as it is.
 */
export function displayAlg(text: string, n: CubeSize, slices: SliceStyle): string {
  if (n === 3) return text
  try {
    return formatAlg(parseAlg(text, n), n, slices)
  } catch (error) {
    if (error instanceof AlgError) return text
    throw error
  }
}
