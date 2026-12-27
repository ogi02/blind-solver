// Orozco: every target is inserted into UBR, the U layer interchanges UBR with the buffer UFR, and the insert is undone.
import type { CaseSet } from './cases.ts'
import { CORNER_TWIST } from './op.ts'

/** The two corners of an Orozco pair that is only a twist: UBR and the buffer UFR. */
const TWISTS: Readonly<Record<string, readonly [string, string]>> = { N: ['NBQ', 'CJM'], Q: ['QBN', 'CMJ'] }

export const OROZCO_CORNERS: CaseSet = {
  id: 'corner/orozco',
  type: 'corner',
  method: 'orozco',
  size: 3,
  swap: { name: "U'", alg: "U'", isInterchange: true },
  special: 'ADEFINQR',
  inPlace: [CORNER_TWIST],
  effect: (letter) => {
    if (letter === 'B') return []
    if (TWISTS[letter]) return TWISTS[letter].map((letters) => ({ type: 'corner', letters: [...letters] }))
    return [{ type: 'corner', letters: ['C', letter, 'B'] }]
  },
  cases: {
    A: "R' F R' B2 R F' R' B2 R2",
    B: '',
    D: "U' R' F R' B2 R F' R' B2 R2 U",
    E: "R2 D R' U R D' R' U' R'",
    F: "R' U' R' D' R U R' D R2",
    G: "B' D2 B",
    H: "R D' R'",
    I: "R2 D R' U2 R D' R' U2 R'",
    K: "B' D B",
    L: "R D2 R'",
    N: "[U, R' D R D' R' D R]",
    O: "R D R'",
    P: "D B' D' B",
    Q: "[R' D R D' R' D R, U]",
    R: "R' U2 R' D' R U2 R' D R2",
    S: "D' R D R'",
    T: "B' D' B",
    U: "D2 R2 D R2 D' R2",
    V: "D R2 D R2 D' R2",
    W: "R2 D R2 D' R2",
    X: "D' R2 D R2 D' R2",
  },
}
