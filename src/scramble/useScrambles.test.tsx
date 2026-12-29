import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { asText, previousSets, scrambleDb, type ScrambleSet } from './history'
import { useScrambles } from './useScrambles'

/** Scrambles that are being made. A test decides when they are ready. */
const maker = vi.hoisted(() => ({ count: 0, isHeld: false, waiting: [] as { give: () => void; fail: () => void }[] }))
vi.mock('./scrambler.ts', () => ({
  prepareScramble: () => Promise.resolve(''),
  nextScramble: () =>
    new Promise<string>((resolve, reject) => {
      const give = () => resolve(`new ${++maker.count}`)
      if (maker.isHeld) maker.waiting.push({ give, fail: () => reject(new Error('No scramble')) })
      else give()
    }),
}))

const EIGHT = ['1', '2', '3', '4', '5', '6', '7', '8']
/** As the versions before #131 stored it. */
const OLD_SET: ScrambleSet = { id: 5, event: 'mbld', number: 3, scrambles: EIGHT }

beforeEach(async () => {
  Object.assign(maker, { count: 0, isHeld: false, waiting: [] })
  // At once: without a set, a hook would make one.
  await scrambleDb.transaction('rw', scrambleDb.sets, async () => {
    await scrambleDb.sets.clear()
    await scrambleDb.sets.put(OLD_SET)
  })
})

async function open(shown = EIGHT) {
  const hook = renderHook(() => useScrambles('mbld', 8))
  await waitFor(() => expect(hook.result.current.current?.scrambles).toEqual(shown))
  const shows = (scrambles: string[]) =>
    waitFor(() => {
      expect(hook.result.current.progress).toBeNull()
      expect(hook.result.current.current?.scrambles).toEqual(scrambles)
    })
  return { ...hook, shows, change: (total: number) => act(async () => hook.result.current.changeCount(total)) }
}
const giveOne = () => act(async () => maker.waiting.shift()!.give())

test('8, then 3, then 12: the same eight and four new ones', async () => {
  const { change, shows, result } = await open()
  await change(3)
  await shows(['1', '2', '3'])
  expect(asText(result.current.current!)).toBe('1. 1\n2. 2\n3. 3')
  await change(4)
  await shows(['1', '2', '3', '4'])
  await change(12)
  await shows([...EIGHT, 'new 1', 'new 2', 'new 3', 'new 4'])
  expect(await scrambleDb.sets.toArray()).toEqual([{ ...OLD_SET, scrambles: [...EIGHT, 'new 1', 'new 2', 'new 3', 'new 4'] }])
})

test('removed cubes are still there after leaving the page, and gone after a new set', async () => {
  const first = await open()
  await first.change(3)
  await first.shows(['1', '2', '3'])
  first.unmount()

  const { change, shows, result } = await open(['1', '2', '3'])
  await change(5)
  await shows(['1', '2', '3', '4', '5'])
  act(() => result.current.makeNew(2))
  await shows(['new 1', 'new 2'])
  await change(3)
  await shows(['new 1', 'new 2', 'new 3'])
  // Nothing about the others is left in "Previous scrambles".
  expect(previousSets(await scrambleDb.list())).toStrictEqual([{ ...OLD_SET, scrambles: ['1', '2', '3', '4', '5'] }])
})

test('"Cancel" goes back to the set before, and keeps the removed cubes', async () => {
  const { change, shows, result } = await open()
  await change(3)
  await shows(['1', '2', '3'])
  maker.isHeld = true
  await change(10)
  await giveOne()
  expect(result.current.progress).toEqual({ scrambles: [...EIGHT, 'new 1'], total: 10 })
  act(() => result.current.cancel())
  await shows(['1', '2', '3'])
  await change(8)
  await shows(EIGHT)
})

test('another number while cubes are made goes on with those that are ready', async () => {
  const { change, shows, result } = await open()
  maker.isHeld = true
  await change(12)
  await giveOne()
  await change(11)
  expect(result.current.progress).toEqual({ scrambles: [...EIGHT, 'new 1'], total: 11 })
  // Without asking for another one.
  expect(maker.waiting).toHaveLength(1)
  await giveOne()
  // As many as are ready: done at once. The rest counts as removed.
  await change(9)
  await shows([...EIGHT, 'new 1'])
  await change(10)
  await shows([...EIGHT, 'new 1', 'new 2'])
})

test('another number while a new set is made stays with the new set', async () => {
  const { change, shows, result } = await open()
  maker.isHeld = true
  act(() => result.current.makeNew(3))
  await giveOne()
  await change(2)
  expect(result.current.progress).toEqual({ scrambles: ['new 1'], total: 2 })
  await giveOne()
  await shows(['new 1', 'new 2'])
  expect(result.current.current?.number).toBe(4)

  // "Cancel" leads to the set before this time, too.
  act(() => result.current.makeNew(3))
  await change(4)
  act(() => result.current.cancel())
  await shows(['new 1', 'new 2'])
  expect(await scrambleDb.sets.count()).toBe(2)
})

test('after a failure, the next try goes on', async () => {
  const { change, shows, result } = await open()
  maker.isHeld = true
  await change(10)
  await giveOne()
  await act(async () => maker.waiting.shift()!.fail())
  expect(result.current.hasFailed).toBe(true)
  maker.isHeld = false
  act(() => result.current.retry())
  await shows([...EIGHT, 'new 1', 'new 2'])
  expect(result.current.hasFailed).toBe(false)
})

test('another tab that changes the same set: both go on with its cubes', async () => {
  const [one, other] = [await open(), await open()]
  await one.change(7)
  await one.shows(EIGHT.slice(0, 7))
  await other.shows(EIGHT.slice(0, 7))
  await other.change(9)
  await other.shows([...EIGHT, 'new 1'])
  await one.shows([...EIGHT, 'new 1'])
  await one.change(10)
  await one.shows([...EIGHT, 'new 1', 'new 2'])
})
