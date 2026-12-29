// What was left on the pages belongs to the data on the device (#134).
import { liveQuery } from 'dexie'
import { db } from '../data/db.ts'
import { ownPlaces } from './place.ts'

/** In every tab: when the data of one account gives way to that of another, or is removed. */
export function followOwner() {
  liveQuery(() => db.getMeta<string>('owner')).subscribe({ next: ownPlaces, error: () => {} })
}
