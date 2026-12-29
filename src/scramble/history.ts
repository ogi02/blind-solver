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
  /** MBLD: cubes taken off the end of the current set, in their old order. They come back before new ones are made. */
  removed?: string[]
}

/** Of all events together, besides the current set of each. */
const KEPT_BEFORE = 20

/** Without the current set of each event. Takes and returns the newest first. */
export const previousSets = (sets: readonly ScrambleSet[]) =>
  sets.filter((set, i) => sets.findIndex(({ event }) => event === set.event) < i)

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
      const previous = previousSets(await this.list())
      await this.sets.bulkDelete(previous.slice(KEPT_BEFORE).map(({ id }) => id))
      // Removed cubes come back only until the next set is made.
      const outdated = previous.filter(({ removed }) => removed).map(({ id }) => id)
      await this.sets.where('id').anyOf(outdated).modify({ removed: undefined })
    })
  }
}

export const scrambleDb = new ScrambleDatabase()
/** Newest first. */
export const useScrambleSets = createLive(() => scrambleDb.list(), scrambleDb)

/** One numbered line for each cube of MBLD, otherwise only the scramble. */
export const asText = ({ event, scrambles }: ScrambleSet) =>
  event === 'mbld' ? scrambles.map((scramble, i) => `${i + 1}. ${scramble}`).join('\n') : scrambles[0]
