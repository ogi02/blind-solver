// Finds the U2 setups for centers: node --experimental-strip-types scripts/u2-centers.ts [xcenter|tcenter] [depth]
// A setup brings the target to the helper (x-centers: Ufr on 4x4 and 5x5; +-centers: Ur on 5x5) and leaves
// every other sticker of the U layer in place. Prints the table that src/methods/u2.ts has; the tests check every setup in it.
import { searchU2Setups, type U2CenterType } from '../src/methods/u2Search.ts'

const type = (process.argv[2] ?? 'xcenter') as U2CenterType
const started = Date.now()
const setups = searchU2Setups(type, Number(process.argv[3] ?? 6))
for (const [letter, setup] of Object.entries(setups)) console.log(`    ${letter}: "${setup}",`)
console.log(`${Object.keys(setups).length} setups in ${Date.now() - started} ms`)
