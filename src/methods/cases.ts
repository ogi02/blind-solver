// The algs of a method, one per target, and the user's own versions of them.
import { AlgError, formatAlg, invert, parseAlg, parseMoves, permutesExactly, simplify, type CubeSize, type Cycle, type MethodId, type Move, type PieceType } from '../cube'
import { db, type Database } from '../data/db.ts'
import { changeWithUndo, type Undo } from '../data/undo.ts'
import { useEffect, useSyncExternalStore } from 'react'
import { createLiveStore, type LiveStore } from '../data/live.ts'
import { M2_EDGES } from './m2.ts'
import { OP_CORNERS, OP_EDGES } from './op.ts'
import { OROZCO_CORNERS } from './orozco.ts'
import { R2_WINGS } from './r2.ts'
import { THREE_STYLE_CORNERS, THREE_STYLE_EDGES } from './threeStyle.ts'
import { U2_TCENTERS, U2_XCENTERS } from './u2.ts'

/** Two pieces that are in their places, but flipped or twisted. */
export type InPlace = {
  id: string
  pieces: readonly [string, string]
  /** How a corner alg turns the two pieces: the first clockwise and the second back, or the other way. */
  turn?: 'clockwise' | 'counterclockwise'
  alg: string
}

export type CaseSet = {
  /** Piece type and method, such as "edge/op". */
  id: string
  type: PieceType
  method: MethodId
  size: CubeSize
  /** Other cubes that the algs must work on too: checked there as well. */
  alsoSizes?: readonly CubeSize[]
  /**
   * With a swap alg, the cases are setup moves for it, which are undone afterwards. An interchange
   * is undone too, after them: the cases are inserts, and the second target of a pair is done backwards.
   */
  swap?: { name: string; alg: string; isInterchange?: boolean }
  /** The cases that the swap alg cannot do: these are whole algs. */
  special?: string
  /** Letters that change places in the second target of a pair, both ways. */
  secondTarget?: Readonly<Record<string, string>>
  parity?: string
  /** Without pairs: the target added when their number is odd, whose alg `parity` is. Named so, not "parity". */
  closingTarget?: string
  /** Flip or twist algs from the tips of the lesson, for the trainer. Sets of pairs have them among their cases. */
  inPlace?: readonly InPlace[]
  /** The cases are pairs of targets, such as "AB", each solved by one alg. */
  byPair?: boolean
  /** With pairs: the target that the last one of an odd number is paired with. */
  lastTarget?: string
  /** What every alg of the method leaves behind, and the next one undoes. */
  leaves?: string
  /** What the whole alg of a case has to do, once `leaves` is undone. Speffz letters. */
  effect: (letters: string) => readonly Cycle[]
  /** Setups or algs by Speffz letters. Empty until `loadCaseSet` if the set has `load`. */
  cases: Readonly<Record<string, string>>
  /** For big sets: the cases come in a file of their own, loaded when needed. */
  load?: () => Promise<Readonly<Record<string, string>>>
}

const CASE_SETS: readonly CaseSet[] = [OP_EDGES, OP_CORNERS, M2_EDGES, OROZCO_CORNERS, THREE_STYLE_EDGES, THREE_STYLE_CORNERS, U2_XCENTERS, U2_TCENTERS, R2_WINGS]
export const findCaseSet = (type: string, method: string) =>
  CASE_SETS.find((set) => set.id === `${type}/${method}`) ?? null

const loading = new Map<string, Promise<CaseSet>>()
const loaded = new Set<string>()
const failed = new Set<string>()
const loadListeners = new Set<() => void>()
export const isLoaded = (set: CaseSet) => !set.load || loaded.has(set.id)

/** Fills in the cases of a set that has them in a file of its own. The same set object, so that every user sees them. */
export function loadCaseSet(set: CaseSet): Promise<CaseSet> {
  if (isLoaded(set)) return Promise.resolve(set)
  let promise = loading.get(set.id)
  if (!promise) {
    setLoadFailed(set, false)
    promise = set.load!().then((cases) => {
      set.cases = cases
      loaded.add(set.id)
      loadListeners.forEach((notify) => notify())
      return set
    })
    // Another try next time, such as after going offline before the file was cached.
    promise.catch(() => {
      loading.delete(set.id)
      setLoadFailed(set, true)
    })
    loading.set(set.id, promise)
  }
  return promise
}

function setLoadFailed(set: CaseSet, hasFailed: boolean) {
  if (failed.has(set.id) === hasFailed) return
  if (hasFailed) failed.add(set.id)
  else failed.delete(set.id)
  loadListeners.forEach((notify) => notify())
}

export const loadAllCaseSets = () => Promise.all(CASE_SETS.map(loadCaseSet))

const subscribeToLoads = (listener: () => void) => {
  loadListeners.add(listener)
  return () => void loadListeners.delete(listener)
}

/** Whether the last try to load the cases failed. */
export const useLoadFailed = (set: CaseSet) => useSyncExternalStore(subscribeToLoads, () => failed.has(set.id))

/** The set, `null` if there is none, and `undefined` while its cases are not there: see `LoadingCases`. */
export function useCaseSet(type: string, method: string): CaseSet | null | undefined {
  const set = findCaseSet(type, method)
  const isReady = useSyncExternalStore(subscribeToLoads, () => !set || isLoaded(set))
  useEffect(() => {
    if (set && !isLoaded(set)) loadCaseSet(set).catch(() => {})
  }, [set])
  if (!set) return null
  return isReady ? set : undefined
}

/** Where an own alg was imported from (#12). Algs typed in by the user have none. */
export type AlgSource = { from: 'file'; name: string } | { from: 'paste' }

/** `isSetup`: only the moves before the swap alg. */
export type CaseAlg = { text: string; isSetup: boolean; source?: AlgSource }

/** A stored source, which a backup or another version of the app may have written. */
function readSource(value: unknown): AlgSource | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const { from, name } = value as Record<string, unknown>
  if (from === 'paste') return { from }
  if (from === 'file' && typeof name === 'string') return { from, name }
  return undefined
}

export const defaultAlg = (set: CaseSet, letters: string): CaseAlg => ({
  text: set.cases[letters],
  isSetup: set.swap !== undefined && !set.special?.includes(letters),
})

/** The letter whose alg solves this target. `index` is its place in the memo, from 0. */
export const letterToSolve = ({ secondTarget }: CaseSet, letter: string, index: number) =>
  (index % 2 === 1 && secondTarget?.[letter]) || letter

export function wholeAlg({ swap, size }: CaseSet, { text, isSetup }: CaseAlg, n = size): Move[] {
  const moves = parseMoves(text, n)
  if (!isSetup || !swap) return moves
  // Without an insert, the interchange and its undoing do nothing.
  if (swap.isInterchange && moves.length === 0) return []
  const swapMoves = parseMoves(swap.alg, n)
  return [...moves, ...swapMoves, ...invert(moves), ...(swap.isInterchange ? invert(swapMoves) : [])]
}

/**
 * Every move of the alg, in the stored form, for reading. In 3-style, turns of the same layer that meet at the
 * brackets are one turn, as they are done (#133). An alg without brackets stays as it is written.
 */
export function writtenOut(set: CaseSet, alg: CaseAlg): string {
  const moves = wholeAlg(set, alg)
  const text = formatAlg(moves, set.size)
  return set.byPair && text !== alg.text ? formatAlg(simplify(moves, set.size), set.size) : text
}

/** The moves for the target at `index` in the memo, from 0, on the cube of the set or on one of `alsoSizes`. */
export function targetMoves(set: CaseSet, letter: string, index: number, alg = defaultAlg(set, letterToSolve(set, letter, index)), n = set.size) {
  const moves = wholeAlg(set, alg, n)
  return index % 2 === 1 && set.swap?.isInterchange ? invert(moves) : moves
}

/**
 * The moves for a whole memo, such as "DPSH". With pairs, the last of an odd number goes with `lastTarget`, and a pair of
 * that target with itself needs nothing.
 */
export function memoMoves(set: CaseSet, memo: string, algOf = (letters: string) => defaultAlg(set, letters), n = set.size): Move[] {
  const letters = memo.replaceAll(' ', '')
  if (!set.byPair) return [...letters].flatMap((letter, index) => targetMoves(set, letter, index, algOf(letterToSolve(set, letter, index)), n))
  const pairs = letters.match(/..?/g) ?? []
  return pairs.flatMap((pair) => {
    const whole = pair.length === 1 ? pair + set.lastTarget : pair
    if (whole[0] === whole[1]) return []
    if (!Object.hasOwn(set.cases, whole)) throw new RangeError(`No alg for ${whole} in ${set.id}`)
    return wholeAlg(set, algOf(whole), n)
  })
}

export type CheckedAlg = { alg: CaseAlg } | { error: AlgError | 'wrong' }

/** Reads an alg for a case: setup moves if the method has them, or an alg that does everything itself. */
export function checkAlg(set: CaseSet, letters: string, input: string): CheckedAlg {
  try {
    // With spaces between the moves, however it was typed. Brackets stay.
    const text = formatAlg(parseAlg(input, set.size), set.size)
    const sizes = [set.size, ...(set.alsoSizes ?? [])]
    // The whole alg first: the swap alg itself would also work as its own setup.
    for (const isSetup of set.swap ? [false, true] : [false]) {
      const alg = { text, isSetup }
      const works = (n: CubeSize) =>
        permutesExactly(n, [...wholeAlg(set, alg, n), ...invert(parseMoves(set.leaves ?? '', n))], set.effect(letters))
      if (sizes.every(works)) return { alg }
    }
    return { error: 'wrong' }
  } catch (error) {
    if (error instanceof AlgError) return { error }
    throw error
  }
}

/** The user's own algs by case set and letters, such as "edge/op/L". */
export type Overrides = ReadonlyMap<string, CaseAlg>

/** The last text that was checked for a case, and its alg if it was right. A full 3-style set takes a moment to check. */
const checkedTexts = new Map<string, { text: string; alg: CaseAlg | null }>()
function checkStored(set: CaseSet, letters: string, text: string): CaseAlg | null {
  const id = overrideId(set, letters)
  let last = checkedTexts.get(id)
  if (last?.text !== text) {
    const checked = checkAlg(set, letters, text)
    last = { text, alg: 'alg' in checked ? checked.alg : null }
    checkedTexts.set(id, last)
  }
  return last!.alg
}

/** Those of one set. Without its cases nobody can say which there are, and "none" would be wrong: exports and imports rely on it. */
export async function readOverrides(database: Database, set: CaseSet): Promise<Overrides> {
  if (!isLoaded(set)) throw new Error(`The cases of ${set.id} are not loaded`)
  const overrides = new Map<string, CaseAlg>()
  const start = overrideId(set, '')
  const records = await database.records.where('[kind+id]').between(['alg', start], ['alg', `${start}\uffff`]).toArray()
  for (const { id, data, deleted } of records) {
    const letters = id.slice(start.length)
    const { text, source } = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {}
    if (deleted || !Object.hasOwn(set.cases, letters) || typeof text !== 'string') continue
    // Checked here too: a backup or another version of the app can hold anything.
    const alg = checkStored(set, letters, text)
    const from = readSource(source)
    if (alg) overrides.set(id, from ? { ...alg, source: from } : alg)
  }
  return overrides
}

/**
 * Deletes the user's algs for these case sets that no longer do what the set needs, such as OP corner
 * algs from when the buffer was A (#47). Deleted, not only ignored, so that the account loses them too.
 * Not those of a set that is not loaded: without its cases, every alg would look wrong.
 */
export async function removeInvalidOverrides(database: Database, setIds: readonly string[]) {
  const invalid = (await database.list('alg')).flatMap(({ id, data }) => {
    const cut = id.lastIndexOf('/')
    const set = CASE_SETS.find((other) => other.id === id.slice(0, cut))
    if (!set || !setIds.includes(set.id) || !isLoaded(set)) return []
    const letters = id.slice(cut + 1)
    const text = typeof data === 'object' && data !== null ? (data as Record<string, unknown>).text : null
    const valid = Object.hasOwn(set.cases, letters) && typeof text === 'string' && 'alg' in checkAlg(set, letters, text)
    return valid ? [] : [id]
  })
  if (invalid.length > 0) await database.remove('alg', invalid)
}

const overrideStores = new Map<string, LiveStore<Overrides>>()
const NOT_KNOWN: LiveStore<Overrides> = { subscribe: () => () => {}, get: () => null }

/**
 * The user's own algs of this set. `null` until they are read, which starts once the cases of the set are loaded: see
 * `useCaseSet`. So a file that is missing keeps back only the own algs of its set, and `null` never means "none".
 */
export function useOverrides(set: CaseSet): Overrides | null {
  const isReady = useSyncExternalStore(subscribeToLoads, () => isLoaded(set))
  let store = NOT_KNOWN
  if (isReady) {
    store = overrideStores.get(set.id) ?? createLiveStore(() => readOverrides(db, set))
    overrideStores.set(set.id, store)
  }
  return useSyncExternalStore(store.subscribe, store.get)
}

export const overrideId = (set: CaseSet, letters: string) => `${set.id}/${letters}`

export const saveOverride = (database: Database, set: CaseSet, letters: string, { text }: CaseAlg): Promise<Undo> =>
  changeWithUndo(database, 'alg', [{ id: overrideId(set, letters), data: { text } }])

/** Own algs from a comm sheet, with where they come from. An alg that is the app's own removes the override instead. */
export async function saveImported(
  database: Database,
  set: CaseSet,
  algs: readonly { pair: string; text: string; isDefault: boolean }[],
  source: AlgSource,
) {
  const reverted = algs.filter(({ isDefault }) => isDefault).map(({ pair }) => overrideId(set, pair))
  const saved = algs.filter(({ isDefault }) => !isDefault).map(({ pair, text }) => ({ id: overrideId(set, pair), data: { text, source } }))
  return changeWithUndo(database, 'alg', saved, reverted)
}

export const revertOverride = (database: Database, set: CaseSet, letters: string) =>
  database.remove('alg', [overrideId(set, letters)])
