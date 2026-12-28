// Finds the r2 wing setups: node --experimental-strip-types scripts/r2-wings.ts [depth]
// A setup brings the target to UBr; setup, r2, setup undone and one more r2 must be exactly the 3-cycle of DFr, the target
// and UBr on 4x4 and 5x5, with every center where it was. src/methods/r2.ts has those up to four moves;
// for C, K, Q and W it has others, which build on each other (#116). The tests check them.
import { searchR2Setups } from '../src/methods/r2Search.ts'

const started = Date.now()
const setups = searchR2Setups(Number(process.argv[2] ?? 4))
for (const [letter, setup] of Object.entries(setups)) console.log(`    ${letter}: "${setup}",`)
console.log(`${Object.keys(setups).length} setups in ${Date.now() - started} ms`)
