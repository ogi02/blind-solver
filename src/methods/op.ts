// Old Pochmann: every target is brought to one spot, swapped with the buffer, and brought back.
import type { Cycle, PieceType } from '../cube'
import type { CaseSet, InPlace } from './cases.ts'

const T_PERM = "R U R' U' R' F R2 U' R' U' R U R' F'"
const Y_PERM = "R U' R' U' R U R' F' R U R' U' R' F R"
/** Undoes what an odd number of both swaps leaves: UB and UL, and UBR and UFR, have changed places. */
export const OP_PARITY = "R U R' F' R U2 R' U2 R' F R U R U2 R' U'"

/** These flip or twist two pieces and move nothing else. The lessons of M2 and Orozco use them too. */
export const EDGE_FLIP: InPlace = { id: 'flip', pieces: ['UF', 'UB'], alg: "M' U M' U M' U2 M U M U M U2" }
export const CORNER_TWIST: InPlace = {
  id: 'twist-clockwise',
  pieces: ['UFR', 'UFL'],
  turn: 'clockwise',
  alg: "R' D R D' R' D R U' R' D' R D R' D' R U",
}
const CORNER_TWIST_BACK: InPlace = {
  id: 'twist-counterclockwise',
  pieces: ['UFR', 'UFL'],
  turn: 'counterclockwise',
  alg: "U' R' D R D' R' D R U R' D' R D R' D' R",
}

const SIDE_EFFECTS = {
  edge: { type: 'corner', letters: ['B', 'C'] },
  corner: { type: 'edge', letters: ['A', 'D'] },
} as const satisfies Record<string, Cycle>

const swaps = (type: PieceType & keyof typeof SIDE_EFFECTS, buffer: string) => (letter: string) => [
  { type, letters: [buffer, letter] },
  SIDE_EFFECTS[type],
]

export const OP_EDGES: CaseSet = {
  id: 'edge/op',
  type: 'edge',
  method: 'op',
  size: 3,
  swap: { name: 'T-perm', alg: T_PERM },
  parity: OP_PARITY,
  inPlace: [EDGE_FLIP],
  effect: swaps('edge', 'B'),
  cases: {
    A: "Lw2 D' L2",
    C: 'Lw2 D L2',
    D: '',
    E: "L' Dw L'",
    F: "Dw' L",
    G: "L' Dw' L",
    H: "Dw L'",
    I: "Lw D' L2",
    J: 'Dw2 L',
    K: 'Lw D L2',
    L: "L'",
    N: 'Dw L',
    O: "D' Lw D L2",
    P: "Dw' L'",
    Q: "Lw' D L2",
    R: 'L',
    S: "Lw' D' L2",
    T: "Dw2 L'",
    U: "D' L2",
    V: 'D2 L2',
    W: 'D L2',
    X: 'L2',
  },
}

export const OP_CORNERS: CaseSet = {
  id: 'corner/op',
  type: 'corner',
  method: 'op',
  size: 3,
  swap: { name: 'Y-perm', alg: Y_PERM },
  parity: OP_PARITY,
  inPlace: [CORNER_TWIST, CORNER_TWIST_BACK],
  effect: swaps('corner', 'E'),
  cases: {
    B: 'R2',
    C: 'F2 D',
    D: 'F2',
    F: "F' D",
    G: "F'",
    H: "D' R",
    I: "F R'",
    J: "R'",
    K: "F' R'",
    L: "F2 R'",
    M: 'F',
    N: "R' F",
    O: 'R2 F',
    P: 'R F',
    Q: "R D'",
    S: "D F'",
    T: 'R',
    U: 'D',
    V: '',
    W: "D'",
    X: 'D2',
  },
}
