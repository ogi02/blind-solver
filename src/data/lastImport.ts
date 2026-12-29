// The last import, for the message about it and its "Undo". Only in memory: a reload forgets it.
import { liveQuery } from 'dexie'
import { useSyncExternalStore } from 'react'
import { db } from './db.ts'
import { undoChange, type Undo } from './undo.ts'

export type LastImport = {
  /** The page that the message is on: the letter pairs, or a case set such as "edge/3style". */
  target: string
  count: number
  leftOut: number
  status: 'imported' | 'undoing' | 'failed' | 'undone'
}

let last: LastImport | null = null
let undo: Undo = []
const listeners = new Set<() => void>()
const set = (value: LastImport | null) => {
  last = value
  if (!value || value.status === 'undone') undo = []
  listeners.forEach((notify) => notify())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useLastImport = () => useSyncExternalStore(subscribe, () => last)

/** The account that the data on this device belongs to. */
let owner: string | undefined
let isWatching = false

export function setLastImport(imported: Omit<LastImport, 'status'>, changes: Undo) {
  undo = changes
  set({ ...imported, status: 'imported' })
  if (isWatching) return
  isWatching = true
  // After a logout that does not keep the data, or in another account, the import is not there any more.
  liveQuery(() => db.getMeta<string>('owner')).subscribe({
    next(found) {
      if (owner !== undefined && found !== owner) set(null)
      owner = found
    },
    error: () => {},
  })
}

export const closeLastImport = () => set(null)

/** Returns whether it worked. */
export async function undoLastImport(): Promise<boolean> {
  const undoing = last
  if (!undoing || undoing.status === 'undoing' || undoing.status === 'undone') return false
  const started: LastImport = { ...undoing, status: 'undoing' }
  set(started)
  let status: LastImport['status'] = 'undone'
  try {
    await undoChange(db, undo)
  } catch {
    status = 'failed'
  }
  // Unless another import or a logout came in between.
  if (last === started) set({ ...started, status })
  return status === 'undone'
}
