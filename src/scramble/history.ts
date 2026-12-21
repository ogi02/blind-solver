// The scrambles made on this device. In a database of their own, because they are not part of the account.
import Dexie, { type Table } from 'dexie'
import { createLive } from '../data/live.ts'
import type { ScrambleEvent } from './events.ts'

export type ScrambleSet = {
  /** When it was made, in milliseconds. */
  id: number
  event: ScrambleEvent
  /** Counts the sets of this event. */
  number: number
  /** One for each cube. */
  scrambles: string[]
}

/** The current set, and 20 before it. */
export const KEPT_SETS = 21

export class ScrambleDatabase extends Dexie {
  sets!: Table<ScrambleSet, number>

  constructor(name = 'blind-learner-scrambles') {
    super(name)
    this.version(1).stores({ sets: 'id' })
  }

  /** Newest first. */
  list() {
    return this.sets.orderBy('id').reverse().toArray()
  }

  save(set: ScrambleSet) {
    return this.transaction('rw', this.sets, async () => {
      await this.sets.put(set)
      await this.sets.bulkDelete(await this.sets.orderBy('id').reverse().offset(KEPT_SETS).primaryKeys())
    })
  }
}

export const scrambleDb = new ScrambleDatabase()
/** Newest first. */
export const useScrambleSets = createLive(() => scrambleDb.list(), scrambleDb)

/** One numbered line for each cube of MBLD, otherwise only the scramble. */
export const asText = ({ event, scrambles }: ScrambleSet) =>
  event === 'mbld' ? scrambles.map((scramble, i) => `${i + 1}. ${scramble}`).join('\n') : scrambles[0]
