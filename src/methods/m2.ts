// M2: every target is brought to UB, swapped with the buffer DF by an M2, and brought back.
import type { CaseSet } from './cases.ts'
import { EDGE_FLIP } from './op.ts'

/** After an odd number of targets: turns the M slice back, and leaves only UB and UL swapped. */
export const M2_PARITY = "D' L2 D M2 D' L2 D"

export const M2_EDGES: CaseSet = {
  id: 'edge/m2',
  type: 'edge',
  method: 'm2',
  size: 3,
  swap: { name: 'M2', alg: 'M2' },
  special: 'CISW',
  secondTarget: { C: 'W', W: 'C', I: 'S', S: 'I' },
  parity: M2_PARITY,
  inPlace: [EDGE_FLIP],
  leaves: 'M2',
  effect: (letter) => {
    if (letter === 'A') return []
    // The buffer piece goes to the other side of the helper: both are flipped.
    if (letter === 'Q') return [{ type: 'edge', letters: ['U', 'K'] }, { type: 'edge', letters: ['A', 'Q'] }]
    return [{ type: 'edge', letters: ['U', letter, 'A'] }]
  },
  cases: {
    A: '',
    B: "R' U R U'",
    C: "U2 M' U2 M'",
    D: "L U' L' U",
    E: "B L' B'",
    F: "B L2 B'",
    G: "B L B'",
    H: "L' B L B'",
    I: "U' R' F' R S R' F R S' U M2",
    J: "U R U'",
    L: "U' L' U",
    M: "B' R B",
    N: "R B' R' B",
    O: "B' R' B",
    P: "B' R2 B",
    Q: "B' R' B R' U R U'",
    R: "U' L U",
    S: "M2 U' S R' F' R S' R' F R U",
    T: "U R' U'",
    V: "U R2 U'",
    W: "M U2 M U2",
    X: "U' L2 U",
  },
}
