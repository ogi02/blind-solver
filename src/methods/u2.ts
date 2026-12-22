// U2 for centers: every target is brought to the helper, swapped with the buffer by a U2, and brought back.
// x-centers (#15): buffer Ubl (A), helper Ufr (C), on 4x4 and 5x5. +-centers (#16): buffer Ul (D), helper Ur (B), on 5x5 only.
import type { CaseSet } from './cases.ts'
import type { PieceType } from '../cube'

/** What a U2 target does once the U2 it leaves is undone: buffer, target and helper cycle; the helper itself does nothing. */
const u2Effect = (type: PieceType, buffer: string, helper: string) => (letter: string) =>
  letter === helper ? [] : [{ type, letters: [buffer, letter, helper] }]

export const U2_XCENTERS: CaseSet = {
  id: 'xcenter/u2',
  type: 'xcenter',
  method: 'u2',
  size: 4,
  alsoSizes: [5],
  swap: { name: 'U2', alg: 'U2' },
  // Urb and Ulf share a slice with the buffer and the helper: no setup reaches them cleanly.
  special: 'BD',
  // After the first target of a pair the U layer is half turned, so B is where D was.
  secondTarget: { B: 'D', D: 'B' },
  // With an odd number of targets, the last one goes with C: a bare U2.
  parity: 'U2',
  closingTarget: 'C',
  leaves: 'U2',
  effect: u2Effect('xcenter', 'A', 'C'),
  // Found by scripts/u2-centers.ts: the shortest clean setups, by move count and then ease (r u R first, l b last).
  cases: {
    // U2 first: the buffer piece is then at C and the piece from B at D. The commutator cycles C, D and A.
    B: "U2 [r: [f u f', U']]",
    C: '',
    // The same, the other way round: it cycles C, B and A.
    D: "U2 [f': [r' u' r, U]]",
    E: "r u r'",
    F: "f r f' r'",
    G: "r' d r",
    H: "f d2 f'",
    I: "r u2 r'",
    J: "f' u f",
    K: "d r' d' r",
    L: "f d f'",
    M: "r u' r'",
    N: "f' u2 f",
    O: "r' d' r",
    P: "f' r f r'",
    Q: "u r u' r'",
    R: "f' u' f",
    S: "r' d2 r",
    T: "f d' f'",
    U: "f R2 u2 R2 f'",
    V: "f' R u2 R' f",
    W: "r F2 u2 F2 r'",
    X: "D f R2 u2 R2 f'",
  },
}

export const U2_TCENTERS: CaseSet = {
  id: 'tcenter/u2',
  type: 'tcenter',
  method: 'u2',
  // A 4x4 has no +-centers.
  size: 5,
  swap: { name: 'U2', alg: 'U2' },
  // Ub and Uf are on the M slice and are swapped by the U2 itself: no setup reaches them cleanly.
  special: 'AC',
  // After the first target of a pair the U layer is half turned, so A is where C was.
  secondTarget: { A: 'C', C: 'A' },
  // With an odd number of targets, the last one goes with B: a bare U2.
  parity: 'U2',
  closingTarget: 'B',
  leaves: 'U2',
  effect: u2Effect('tcenter', 'D', 'B'),
  // Found by `scripts/u2-centers.ts tcenter`: the shortest clean setups, by move count and then ease
  // (r u R first, then F D d f M E, l b S last). None needs more than four moves.
  cases: {
    // U2 first: the buffer piece is then at B and the piece from A at C. The commutator cycles B, C and D.
    A: "U2 [r: [f E' f', U']]",
    B: '',
    // The alg of A backwards: the commutator first, then the U2.
    C: "[r: [U', f E' f']] U2",
    E: "S r S' r'",
    F: "r' E r",
    G: "d S d S'",
    H: "r E' r'",
    I: "S' u S",
    J: "E r' E' r",
    K: "S d S'",
    L: "r E2 r'",
    M: "u S' u S",
    N: "r' E' r",
    O: "S' r S r'",
    P: "r E r'",
    Q: "S' u' S",
    R: "r' E2 r",
    S: "S d' S'",
    T: "E r E' r'",
    U: "D S' u2 S",
    V: "S' u2 S",
    W: "D' S' u2 S",
    X: "D2 S' u2 S",
  },
}
