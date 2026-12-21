/** What a single scramble can be for. */
export const SINGLE_EVENTS = ['3bld', '4bld', '5bld', 'corners', 'edges'] as const
export type SingleEvent = (typeof SINGLE_EVENTS)[number]
export type ScrambleEvent = SingleEvent | 'mbld'

export const MAX_CUBES = 100
