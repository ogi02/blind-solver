// Finds the U2 setups for x-centers: node --experimental-strip-types scripts/u2-centers.ts
// A setup brings the target to Ufr (C) and leaves every other sticker of the U layer in place, on 4x4 and 5x5.
// Prints the table that src/methods/u2.ts has; the tests check every setup in it.
import { searchU2Setups } from '../src/methods/u2Search.ts'

const started = Date.now()
const setups = searchU2Setups(Number(process.argv[2] ?? 6))
for (const [letter, setup] of Object.entries(setups)) console.log(`    ${letter}: "${setup}",`)
console.log(`${Object.keys(setups).length} setups in ${Date.now() - started} ms`)
