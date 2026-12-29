// @vitest-environment node
import { expect, test, vi } from 'vitest'
import { opSolve } from '../methods/opSolve.ts'
import { getFailures } from './failures.ts'

vi.mock('../methods/opSolve.ts', { spy: true })

test('the solves are not calculated when the app starts, but when they are first shown, and only once', () => {
  expect(opSolve).not.toHaveBeenCalled()
  const failures = getFailures()
  expect(opSolve).toHaveBeenCalled()
  vi.mocked(opSolve).mockClear()
  expect(getFailures()).toBe(failures)
  expect(opSolve).not.toHaveBeenCalled()
})
