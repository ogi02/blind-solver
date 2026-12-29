/** What a single scramble can be for. */
export const SINGLE_EVENTS = ['3bld', '4bld', '5bld', 'corners', 'edges'] as const
export type SingleEvent = (typeof SINGLE_EVENTS)[number]
/** Those with one 3x3, which the learning path is about. */
export const EVENTS_3X3 = ['3bld', 'corners', 'edges'] as const satisfies readonly SingleEvent[]
export type Event3x3 = (typeof EVENTS_3X3)[number]
export const is3x3 = (event: SingleEvent): event is Event3x3 => EVENTS_3X3.some((one) => one === event)
export type ScrambleEvent = SingleEvent | 'mbld'

export const MAX_CUBES = 100
