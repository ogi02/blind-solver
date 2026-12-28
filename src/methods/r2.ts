// r2 for wings (#17), on 4x4 and 5x5: every target is brought to UBr, swapped with the buffer DFr by an r2, and brought back.
import type { CaseSet } from './cases.ts'

/**
 * After an odd number of targets (the owner's alg): with the r slice half turned, it turns the slice back and swaps
 * the buffer DFr and the helper UBr, which is what an odd number of targets leaves. On a solved cube, after an r2, it
 * swaps exactly these two wings, and some white U-face centers among themselves, so they stay solved by colour.
 */
export const R2_PARITY = "r' U2 r U2 r' U2 x r U2 r U2 r U2 r2 U2 x' r' U2"

export const R2_WINGS: CaseSet = {
  id: 'wing/r2',
  type: 'wing',
  method: 'r2',
  size: 4,
  alsoSizes: [5],
  swap: { name: 'r2', alg: 'r2' },
  // UFr and DBr are in the r slice: r2 swaps them, so no setup can bring them to UBr.
  special: 'IS',
  // After the first target of a pair the r slice is half turned: UFr is where DBr was.
  secondTarget: { I: 'S', S: 'I' },
  parity: R2_PARITY,
  leaves: 'r2',
  effect: (letter) => (letter === 'A' ? [] : [{ type: 'wing', letters: ['U', letter, 'A'] }]),
  // Setups up to four moves are found by `scripts/r2-wings.ts`: the shortest that leave every other piece and every
  // center exactly as it was on 4x4 and 5x5, by move count and then ease. Q is brought to P, with P's setup after it, and
  // C, K and W are brought to Q (#116).
  cases: {
    A: '',
    B: "R U R' U'",
    C: "l' U R' U' B' R2 B",
    D: "L U' L' U",
    E: "B L' B'",
    F: "B L2 B'",
    G: "B L B'",
    H: "B' U B U'",
    // A commutator that cycles DFr, UFr and UBr, and the r2.
    I: "[F: [d, R U R']] r2",
    J: "U R U'",
    K: "l2 U R' U' B' R2 B",
    L: "U' L' U",
    M: "B' R B",
    N: "B U B' U'",
    O: "B' R' B",
    P: "B' R2 B",
    Q: "U R' U' B' R2 B",
    R: "U' L U",
    // The alg of I backwards.
    S: "r2 [F: [R U R', d]]",
    T: "U R' U'",
    V: "U R2 U'",
    W: "l U R' U' B' R2 B",
    X: "U' L2 U",
  },
}
