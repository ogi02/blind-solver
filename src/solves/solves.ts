// The ten example solves. The scrambles come from a search in random states, except the last, which was not chosen.
// Everything that is not here is computed from the cube model.
import { applyMoves, parseMoves, solvedCube, type CubeState } from '../cube'
import type { OpMemo } from '../methods/opSolve.ts'

export type ExampleSolve = OpMemo & {
  scramble: string
  /** In English in every language, of the example words of the corner memo. */
  story: string
  /** Points out the pieces that are solved from the start. */
  showsSolved?: boolean
}

/** Their names and what is new in each are in the texts, under the number of the solve. Finished ones are saved by number. */
export const SOLVES: readonly ExampleSolve[] = [
  {
    scramble: "F2 R2 F' L2 F' R2 U2 B' U2 B2 D2 B' U' B' F2 R' D' B R2 U2 R",
    corners: 'GPBT',
    edges: 'OKNIDP',
    story: 'There is a grape in my boot.',
    showsSolved: true,
  },
  {
    scramble: "U2 B2 D2 R' F2 L' B2 R D2 U2 R' D' F R B D L B R2 D",
    corners: 'PIJNGT',
    edges: 'ECOSUPTA',
    story: 'The pizza fell on my jeans, and a goat ate both.',
  },
  {
    scramble: "U' R2 D B2 D2 L2 F2 R2 U B2 U2 L2 B U' F' U' L F2 R2 U' F",
    corners: 'COVLDN',
    edges: 'PSTVHIEGAV',
    story: 'A cobra plays the violin for a dinosaur.',
  },
  {
    scramble: "F2 L2 B' D R' L' U D' L D F' R2 U2 D2 F2 R2 F' D2 R2 F2 U2",
    corners: 'CGKWFXNG',
    edges: 'LAKTHEJOWI',
    story: 'In a cage, a kiwi and a fox share the last nugget.',
  },
  {
    scramble: "R' D' B2 R2 U2 B2 L U2 F2 L D2 B2 D2 L2 U' L' B F' R U' F",
    corners: 'NSJPIGT',
    edges: 'SAGELUNPVIH',
    story: 'A nurse drives a jeep to an igloo and finds a tiger inside.',
  },
  {
    scramble: "R L' B' L B R2 L' U' L' B2 R U2 L' B2 U2 B2 R B2",
    corners: 'BDJGSTG',
    edges: 'JAHEGOINLSF',
    story: 'On the bed stands a jug with a star on it, full of gold.',
  },
  {
    scramble: "F' R2 B2 L' B2 R' D2 R U2 B2 L2 B2 R' D' R' F D B' U B R2",
    corners: 'LMBVOX',
    edges: 'GORNAPLUWIDE',
    story: 'With a lemon on its head, a beaver rides an ox.',
  },
  {
    scramble: "U2 F D2 B' R2 F D2 B' F2 R2 D2 F L' U' B F' R2 F' D' F",
    corners: 'PUSCDNWT',
    edges: 'DPUGAWITRO',
    story: 'A puma in a scarf and a dinosaur wave at the waiter.',
  },
  {
    scramble: "R' U B' D' F' R' D L D F2 B2 R2 U R2 F2 U2 F2 B2 D R2",
    corners: 'HICWLNWPV',
    edges: 'SLAHGEDNIKJOT',
    story: 'A hippo rides a cow, a lion cracks the whip, and down falls the vase.',
  },
  {
    scramble: "L' U' F2 L2 B2 F2 U' L2 F2 D U L2 D' R' D2 L U' B' R' F L'",
    corners: 'UDTHCNHPK',
    edges: 'PDKLXHQTWOI',
    story: 'An undertaker sells a tooth for a coin and plays the harp for the king.',
  },
]

export const scrambledCube = ({ scramble }: Pick<ExampleSolve, 'scramble'>): CubeState => applyMoves(solvedCube(3), parseMoves(scramble, 3))
