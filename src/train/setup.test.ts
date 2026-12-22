// @vitest-environment node
import { expect, test } from 'vitest'
import { applyMoves, formatAlg, invert, isSolved, parseMoves, solvedCube, SPEFFZ } from '../cube'
import { findCaseSet, loadAllCaseSets } from '../methods/cases'
import { makeSetupScramble, MIN_SETUP_MOVES } from '../scramble/make'
import { decksOf, deckCases, setupRequest } from './deck'

test('every setup scramble leads to its case, and does not show the alg', { timeout: 120_000 }, async () => {
  await loadAllCaseSets()
  const sets = ['edge/op', 'corner/op', 'edge/m2', 'corner/orozco', 'edge/3style', 'corner/3style'].map((id) =>
    findCaseSet(...(id.split('/') as [string, string]))!,
  )
  let shortest = Infinity
  let count = 0
  for (const deck of sets.flatMap(decksOf)) {
    for (const item of deckCases(deck, new Map(), SPEFFZ)) {
      const request = setupRequest(deck.set, item.moves)!
      const found = await makeSetupScramble(request.state)
      const scramble = [found, request.after].filter(Boolean).join(' ')
      const name = `${deck.set.id} ${item.key}: ${scramble}`
      expect(found, name).not.toContain(formatAlg(invert(item.moves), 3))
      expect(found, name).not.toContain(item.answer)
      expect(found.split(' ').length, name).toBeGreaterThanOrEqual(MIN_SETUP_MOVES)
      expect(isSolved(applyMoves(solvedCube(3), parseMoves(`${scramble} ${item.answer}`, 3))), name).toBe(true)
      shortest = Math.min(shortest, found.split(' ').length)
      count++
    }
  }
  expect(count).toBeGreaterThan(900)
  console.log(`${count} cases, shortest scramble ${shortest} moves`)
})
