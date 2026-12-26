import type { Face } from '../cube/geometry.ts'

/** The names of the colours in the texts. */
export const COLOURS = { U: 'white', L: 'orange', F: 'green', R: 'red', B: 'blue', D: 'yellow' } as const satisfies Record<Face, string>
