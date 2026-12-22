// Writes the bundled 3-style algs, from the buffers UF and UFR: node --experimental-strip-types scripts/three-style.ts
// Takes about a minute. The tests check every alg in the files, and that a few of them are what the search finds.
import { writeFileSync } from 'node:fs'
import { searchCommutators, searchTurns } from '../src/methods/threeStyleSearch.ts'

for (const type of ['edge', 'corner'] as const) {
  const started = Date.now()
  const cases = { ...searchCommutators(type), ...searchTurns(type) }
  const sorted = Object.fromEntries(Object.entries(cases).sort(([x], [y]) => (x < y ? -1 : 1)))
  const file = new URL(`../src/methods/three-style-${type}s.json`, import.meta.url)
  writeFileSync(file, `${JSON.stringify(sorted, null, 1)}\n`)
  console.log(`${type}: ${Object.keys(sorted).length} cases in ${Date.now() - started} ms`)
}
