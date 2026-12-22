// U2 for x-centers (#15): every target is brought to Ufr (C), swapped with the buffer Ubl (A) by a U2,
// and brought back. The same algs work on 4x4 and 5x5.
import type { CaseSet } from './cases.ts'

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
  effect: (letter) => (letter === 'C' ? [] : [{ type: 'xcenter', letters: ['A', letter, 'C'] }]),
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
