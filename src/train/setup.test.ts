// @vitest-environment node
import { expect, test } from 'vitest'
import { applyMoves, isSolved, parseMoves, solvedCube, SPEFFZ } from '../cube'
import { findCaseSet, loadCaseSet } from '../methods/cases'
import { makeSetupScramble } from '../scramble/make'
import { deckCases, setupRequest, type Deck } from './deck'

test('the setup scramble leads to the case: the alg solves the cube after it', { timeout: 60_000 }, async () => {
  const decks: Deck[] = [
    ...(['edge/op', 'corner/op', 'edge/m2', 'corner/orozco'] as const).map((id) => ({ set: findCaseSet(...(id.split('/') as [string, string]))!, part: 'algs' as const })),
    { set: findCaseSet('edge', 'm2')!, part: 'specials' },
    { set: await loadCaseSet(findCaseSet('corner', '3style')!), part: 'specials' },
  ]
  for (const deck of decks) {
    // Every few cases, to keep the test short.
    for (const item of deckCases(deck, new Map(), SPEFFZ).filter((_, index) => index % 4 === 0)) {
      const request = setupRequest(deck.set, item.moves)!
      const scramble = [await makeSetupScramble(request.state), request.after].filter(Boolean).join(' ')
      // Not the alg backwards, which would give it away.
      expect(scramble).not.toContain(item.answer)
      const after = applyMoves(solvedCube(3), parseMoves(`${scramble} ${item.answer}`, 3))
      expect(isSolved(after), `${deck.set.id} ${item.key}: ${scramble}`).toBe(true)
    }
  }
})
