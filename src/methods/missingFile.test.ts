// The file of a 3-style set that cannot be loaded (#156). In a file of its own, because a set stays loaded.
import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { createBackup } from '../data/backup'
import { db } from '../data/db'
import { useStorageFailed } from '../data/live'
import * as cube from '../cube'
import { findCaseSet, loadCaseSet, readOverrides, removeInvalidOverrides, saveOverride, useCaseSet, useOverrides } from './cases'

vi.mock('../cube', async (load) => {
  const all = await load<typeof cube>()
  return { ...all, permutesExactly: vi.fn(all.permutesExactly) }
})

const m2 = findCaseSet('edge', 'm2')!
const op = findCaseSet('edge', 'op')!
const corners = findCaseSet('corner', '3style')!
const M2_R = "U' L U D D'"
const PT = "R U R' D' R U' R' D"
const load = corners.load!

test('own algs of other sets are there while a file is missing, and those of its set once it is loaded', async () => {
  corners.load = () => Promise.reject(new TypeError('Failed to fetch'))
  await db.save('alg', [
    { id: 'edge/op/L', data: { text: 'L Lw2' } },
    { id: 'edge/op/D', data: { text: 'R L' } },
    { id: 'corner/3style/PT', data: { text: PT } },
  ])
  const before = await db.records.toArray()
  const ofEdges = renderHook(() => useOverrides(op))
  const ofCorners = renderHook(() => ({ set: useCaseSet('corner', '3style'), overrides: useOverrides(corners) }))
  const storage = renderHook(useStorageFailed)

  await waitFor(() => expect([...(ofEdges.result.current?.keys() ?? [])]).toEqual(['edge/op/L']))
  await expect(loadCaseSet(corners)).rejects.toThrow()
  expect(ofCorners.result.current.set).toBeUndefined()
  // Not known, which is something else than none.
  expect(ofCorners.result.current.overrides).toBeNull()
  await expect(readOverrides(db, corners)).rejects.toThrow('not loaded')
  expect(storage.result.current).toBe(false)

  // It writes nothing, takes nothing for invalid, and everything is in the backup.
  await removeInvalidOverrides(db, ['corner/3style'])
  expect(await db.records.toArray()).toEqual(before)
  expect((await createBackup(db)).records.map(({ id }) => id)).toContain('corner/3style/PT')

  // Newly saved ones appear.
  await act(() => saveOverride(db, op, 'D', { text: '', isSetup: true }))
  await waitFor(() => expect(ofEdges.result.current?.size).toBe(2))

  // Every result since the file arrived is either not known or complete.
  corners.load = load
  const seen: (number | undefined)[] = []
  renderHook(() => {
    const [set, overrides] = [useCaseSet('corner', '3style'), useOverrides(corners)]
    if (set) seen.push(overrides?.size)
  })
  await act(() => loadCaseSet(corners))
  await waitFor(() => expect(ofCorners.result.current.overrides?.get('corner/3style/PT')?.text).toBe(PT))
  expect(new Set(seen)).toEqual(new Set([undefined, 1]))
})

test('only an own alg whose text changed is checked again', async () => {
  const count = vi.mocked(cube.permutesExactly)
  await db.save('alg', [
    { id: 'edge/m2/R', data: { text: M2_R } },
    { id: 'edge/m2/H', data: { text: 'nonsense' } },
  ])
  const { result } = renderHook(() => useOverrides(m2))
  await waitFor(() => expect(result.current?.has('edge/m2/R')).toBe(true))
  count.mockClear()
  await act(() => db.save('alg', [{ id: 'edge/op/L', data: { text: "L Lw2 U U'" } }]))
  await act(() => db.save('alg', [{ id: 'edge/m2/H', data: { text: m2.cases.H } }]))
  await waitFor(() => expect(result.current?.has('edge/m2/H')).toBe(true))
  const isAboutR = ([, , cycles]: Parameters<typeof cube.permutesExactly>) => JSON.stringify(cycles) === JSON.stringify(m2.effect('R'))
  expect(count.mock.calls.filter(isAboutR)).toEqual([])
  // As a sync writes it, and with where it came from.
  await act(() => db.records.put({ kind: 'alg', id: 'edge/m2/R', data: { text: `${M2_R} U U'`, source: { from: 'paste' } }, deleted: false, updatedAt: 9e12, dirty: 0 }))
  await waitFor(() => expect(result.current?.get('edge/m2/R')).toMatchObject({ text: `${M2_R} U U'`, source: { from: 'paste' } }))
  expect(count.mock.calls.filter(isAboutR).length).toBeGreaterThan(0)
  await act(() => db.records.put({ kind: 'alg', id: 'edge/m2/R', data: { text: 'R' }, deleted: false, updatedAt: 9e12 + 1, dirty: 0 }))
  await waitFor(() => expect(result.current?.has('edge/m2/R')).toBe(false))
})
