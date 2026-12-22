// @vitest-environment node
import { puzzles } from 'cubing/puzzles'
import { describe, expect, test } from 'vitest'
import { formatAlg, invert, mirror, parseMoves, type Move } from './alg'
import type { Amount, CubeSize } from './geometry'
import { PIECE_TYPES, SPEFFZ, stickerName } from './lettering'
import { METHODS } from './methods'
import {
  applyMoves,
  cyclesExactly,
  isSolved,
  letterAt,
  normalizeOrientation,
  permutesExactly,
  pieceStatus,
  solvedCube,
  type CubeState,
} from './state'

const after = (n: CubeSize, alg: string) => applyMoves(solvedCube(n), parseMoves(alg, n))

/** Position names of the pieces that moved, one name per piece sticker with a letter. */
const moved = (state: CubeState) =>
  PIECE_TYPES[state.n].flatMap((type) =>
    [...SPEFFZ]
      .filter((letter) => letterAt(state, type, letter) !== letter)
      .map((letter) => `${stickerName(state.n, type, letter)}<${stickerName(state.n, type, letterAt(state, type, letter))}`),
  )

/** Repeatable random numbers. */
function randomizer(seed: number) {
  let state = seed
  return (below: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor((state / 2 ** 32) * below)
  }
}

const FAMILIES: Record<CubeSize, string[]> = {
  3: ['U', 'D', 'L', 'R', 'F', 'B', 'Uw', 'Rw', 'Fw', 'M', 'E', 'S', 'x', 'y', 'z'],
  4: ['U', 'D', 'L', 'R', 'F', 'B', 'Uw', 'Dw', 'Lw', 'Rw', 'Fw', 'Bw', '2R', '2D', 'x', 'y', 'z'],
  5: ['U', 'D', 'L', 'R', 'F', 'B', 'Uw', 'Dw', 'Lw', 'Rw', 'Fw', 'Bw', '3Rw', '3Uw', '2L', '2B', '3F', 'x', 'y', 'z'],
}

const randomMoves = (n: CubeSize, length: number, random: (below: number) => number): Move[] =>
  Array.from({ length }, () => ({
    type: 'move',
    family: FAMILIES[n][random(FAMILIES[n].length)],
    amount: (random(3) + 1) as Amount,
  }))

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b

/** How often a permutation must be repeated until nothing moves; `spin` adds piece orientation. */
function order(from: ArrayLike<number>, spin: ArrayLike<number> = [], spins = 1) {
  const seen = new Set<number>()
  let result = 1
  for (let start = 0; start < from.length; start++) {
    let length = 0
    let twist = 0
    for (let i = start; !seen.has(i); i = from[i]) {
      seen.add(i)
      length++
      twist += spin[i] ?? 0
    }
    if (length) result = lcm(result, length * (spins / gcd(spins, twist % spins)))
  }
  return result
}

describe.each([3, 4, 5] as const)('%dx', (n) => {
  test('agrees with cubing.js on how often random algs must be repeated', async () => {
    const puzzle = await puzzles[`${n}x${n}x${n}`].kpuzzle()
    const random = randomizer(n)
    const orders = new Set<number>()
    for (let i = 0; i < 150; i++) {
      const moves = randomMoves(n, 1 + random(12), random)
      const text = formatAlg(moves, n, '2R')
      const { transformationData } = puzzle.algToTransformation(text)
      const expected = puzzle.definition.orbits
        // Fixed centers: this model does not track how they are turned.
        .filter((orbit) => orbit.numPieces > 6)
        .map(({ orbitName, numOrientations }) => {
          const { permutation, orientationDelta } = transformationData[orbitName]
          return order(permutation, orientationDelta, numOrientations)
        })
      const fixedCenters = puzzle.definition.orbits.filter((orbit) => orbit.numPieces === 6)
      expected.push(...fixedCenters.map(({ orbitName }) => order(transformationData[orbitName].permutation)))
      const ours = order(applyMoves(solvedCube(n), moves).stickers)
      expect(ours, text).toBe(expected.reduce(lcm, 1))
      orders.add(ours)
    }
    expect(orders.size).toBeGreaterThan(20)
  })

  test('an alg followed by its inverse changes nothing', () => {
    const random = randomizer(10 + n)
    for (let i = 0; i < 50; i++) {
      const moves = randomMoves(n, 30, random)
      const state = applyMoves(solvedCube(n), [...moves, ...invert(moves)])
      expect(state).toEqual(solvedCube(n))
    }
  })

  test('undoes any whole-cube rotation', () => {
    for (const rotation of ['', 'x', "y' z", 'x2 y', "z' x"]) {
      const state = after(n, `R U ${rotation}`)
      // R and U leave the DBL corner and, on odd cubes, the fixed centers in place.
      expect(normalizeOrientation(state), rotation).toEqual(after(n, 'R U'))
    }
  })
})

test('`r` is the wide move on 3x3, and the inner slice on big cubes', () => {
  expect(after(3, "r u' f2")).toEqual(after(3, "Rw Uw' Fw2"))
  for (const n of [4, 5] as const) {
    expect(after(n, "r u' f2")).toEqual(after(n, "2R 2U' 2F2"))
    expect(after(n, 'R r')).toEqual(after(n, 'Rw'))
  }
})

describe('known 3x3 algs', () => {
  test('a U turn moves UFR to UFL', () => {
    expect(letterAt(after(3, 'U'), 'corner', 'D')).toBe('C')
  })

  test('T-perm swaps UR-UL and UFR-UBR', () => {
    const state = after(3, "R U R' U' R' F R2 U' R' U' R U R' F'")
    expect(moved(state).sort()).toEqual(
      [
        ...['UR<UL', 'UL<UR', 'RU<LU', 'LU<RU'],
        ...['UFR<UBR', 'UBR<UFR', 'FUR<RUB', 'RUB<FUR', 'RUF<BUR', 'BUR<RUF'],
      ].sort(),
    )
  })

  test('Y-perm swaps UBL-UFR and UB-UL', () => {
    const state = after(3, "F R U' R' U' R U R' F' R U R' U' R' F R F'")
    expect(moved(state).sort()).toEqual(
      [
        ...['UB<UL', 'UL<UB', 'BU<LU', 'LU<BU'],
        ...['UBL<UFR', 'UFR<UBL', 'LUB<RUF', 'RUF<LUB', 'BUL<FUR', 'FUR<BUL'],
      ].sort(),
    )
  })

  test("(R U R' U')6 is identity", () => {
    expect(after(3, "(R U R' U')6")).toEqual(solvedCube(3))
    expect(isSolved(after(3, "(R U R' U')5"))).toBe(false)
  })

  test('superflip flips every edge and leaves corners alone', () => {
    const state = after(3, "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2")
    expect([...SPEFFZ].map((letter) => pieceStatus(state, 'edge', letter))).toEqual(Array(24).fill('flipped'))
    expect(isSolved(state, 'corner')).toBe(true)
  })

  test('twist direction', () => {
    // Followed by hand: R' D' R D takes the U sticker of UFR to F on DFR, then to F on UFR,
    // which is one place counterclockwise (clockwise is U, R, F).
    const state = after(3, "(R' D' R D)2")
    expect(letterAt(state, 'corner', 'J')).toBe('C')
    for (const letter of 'CMJ') expect(pieceStatus(state, 'corner', letter)).toBe('twisted-ccw')
    expect(pieceStatus(after(3, "(R' D' R D)4"), 'corner', 'C')).toBe('twisted-cw')
    expect(pieceStatus(after(3, 'R'), 'corner', 'C')).toBe('elsewhere')
    expect(pieceStatus(after(3, 'R'), 'corner', 'A')).toBe('solved')
  })
})

describe('cycle check', () => {
  const comm = parseMoves("[M', U2]", 3)

  test('follows memo direction: UF to DF to UB', () => {
    expect(cyclesExactly(3, comm, 'edge', ['C', 'U', 'A'])).toBe(true)
    expect(cyclesExactly(3, comm, 'edge', ['U', 'A', 'C'])).toBe(true)
    expect(cyclesExactly(3, comm, 'edge', ['C', 'A', 'U'])).toBe(false)
    expect(cyclesExactly(3, invert(comm), 'edge', ['C', 'A', 'U'])).toBe(true)
  })

  test('rejects wrong stickers, extra effects and impossible cycles', () => {
    expect(cyclesExactly(3, comm, 'edge', ['C', 'K', 'A'])).toBe(false)
    expect(cyclesExactly(3, [...comm, ...parseMoves('R', 3)], 'edge', ['C', 'U', 'A'])).toBe(false)
    expect(cyclesExactly(3, comm, 'edge', ['C', 'I', 'A'])).toBe(false)
    expect(cyclesExactly(3, [], 'edge', ['C', 'U', 'A'])).toBe(false)
  })

  test('knows pieces that are turned in place', () => {
    const flip = parseMoves("M' U M' U M' U2 M U M U M U2", 3)
    expect(permutesExactly(3, flip, [{ type: 'edge', letters: ['A', 'Q'] }, { type: 'edge', letters: ['C', 'I'] }])).toBe(true)
    expect(permutesExactly(3, flip, [{ type: 'edge', letters: ['A', 'Q'] }])).toBe(false)
    const twist = parseMoves("R' D R D' R' D R U' R' D' R D R' D' R U", 3)
    const turned = (...cycles: string[]) => permutesExactly(3, twist, cycles.map((letters) => ({ type: 'corner', letters: [...letters] })))
    expect([turned('CMJ', 'DFI'), turned('CJM', 'DIF')].sort()).toEqual([false, true])
    // Two sides of a corner cannot change places.
    expect(turned('CM', 'DF')).toBe(false)
  })

  test('can ignore a rotation at the end', () => {
    const rotated = [...comm, ...parseMoves('x y', 3)]
    expect(cyclesExactly(3, rotated, 'edge', ['C', 'U', 'A'])).toBe(false)
    expect(cyclesExactly(3, rotated, 'edge', ['C', 'U', 'A'], { upToRotation: true })).toBe(true)
  })

  test('ignores a rotation also when the cycle moves the DBL corner of a 4x4', () => {
    for (const n of [3, 4, 5] as const) {
      const corners = parseMoves("[L D: [R' D' R, U2]]", n)
      expect(cyclesExactly(n, corners, 'corner', ['C', 'S', 'D'])).toBe(true)
      expect(cyclesExactly(n, corners, 'corner', ['C', 'S', 'D'], { upToRotation: true })).toBe(true)
      const rotated = [...corners, ...parseMoves("y' z", n)]
      expect(cyclesExactly(n, rotated, 'corner', ['C', 'S', 'D'])).toBe(false)
      expect(cyclesExactly(n, rotated, 'corner', ['C', 'S', 'D'], { upToRotation: true })).toBe(true)
    }
  })

  test('compares centers by piece unless told to use colours', () => {
    const centers = parseMoves("[r' d r, U2]", 4)
    const check = (first: string, centersByColour: boolean) =>
      cyclesExactly(4, centers, 'xcenter', [first, 'G', 'C'], { centersByColour })
    expect([check('A', false), check('A', true)]).toEqual([true, true])
    expect([check('B', false), check('B', true)]).toEqual([false, true])
  })

  test('a mirrored alg cycles the mirrored stickers', () => {
    // UFR, UBL and RDF, seen in a mirror: UFL, UBR and LDF. S mirror: UBR, UFL and RDB.
    const corners = parseMoves("[R' D' R, U2]", 3)
    const cycle = [...SPEFFZ].flatMap((a) =>
      [...SPEFFZ].flatMap((b) => (cyclesExactly(3, corners, 'corner', ['C', a, b]) ? [['C', a, b]] : [])),
    )
    expect(cycle).toHaveLength(1)
    const flip = (letters: string[], pairs: string) =>
      letters.map((letter) => {
        const name = stickerName(3, 'corner', letter)
        const swapped = [...name].map((c) => (pairs.includes(c) ? pairs[1 - pairs.indexOf(c)] : c)).join('')
        return [...SPEFFZ].find(
          (l) => stickerName(3, 'corner', l)[0] === swapped[0] && [...stickerName(3, 'corner', l)].sort().join() === [...swapped].sort().join(),
        )!
      })
    expect(cyclesExactly(3, mirror(corners, 'M'), 'corner', flip(cycle[0], 'LR'))).toBe(true)
    expect(cyclesExactly(3, mirror(corners, 'S'), 'corner', flip(cycle[0], 'FB'))).toBe(true)
  })
})

describe('method definitions', () => {
  const nameOf = (n: CubeSize, type: 'corner' | 'edge' | 'wing' | 'xcenter' | 'tcenter') =>
    METHODS[type].map(({ id, buffer, helper }) =>
      [id, stickerName(n, type, buffer), helper && stickerName(n, type, helper)].filter(Boolean).join(' '),
    )

  test('buffers and helpers match docs/decisions.md', () => {
    expect(nameOf(3, 'edge')).toEqual(['op UR UL', 'm2 DF UB', '3style UF'])
    expect(nameOf(3, 'corner')).toEqual(['op LUB DFR', 'orozco UFR UBR', '3style UFR'])
    expect(nameOf(5, 'wing')).toEqual(['r2 DFr UBr'])
    expect(nameOf(5, 'xcenter')).toEqual(['u2 Ubl Ufr', '3style Ubl'])
    expect(nameOf(5, 'tcenter')).toEqual(['u2 Ul Ur', '3style Ul'])
  })

  test('M2, r2 and U2 swap the buffer with the helper', () => {
    expect(letterAt(after(3, 'M2'), 'edge', 'A')).toBe('U')
    for (const n of [4, 5] as const) {
      expect(letterAt(after(n, 'r2'), 'wing', 'A')).toBe('U')
      expect(letterAt(after(n, 'U2'), 'xcenter', 'C')).toBe('A')
    }
    expect(letterAt(after(5, 'U2'), 'tcenter', 'B')).toBe('D')
  })

  test('an M2 target: edge UR goes to the buffer, centers shift by M2', () => {
    // The setup brings UR to UB and leaves the M slice's other edges alone.
    const state = after(3, "[R' U R U': M2]")
    expect(letterAt(state, 'edge', 'U')).toBe('B')
    expect(isSolved(state)).toBe(false)
    expect(isSolved(applyMoves(state, parseMoves("[R' U R U': M2]", 3)))).toBe(true)
  })
})

test('centers can be compared by colour or by piece', () => {
  // Turns the U centers in place, everything else back home.
  const state = applyMoves(solvedCube(4), parseMoves('U', 4))
  expect(isSolved(state, 'xcenter')).toBe(true)
  expect(isSolved(state, 'xcenter', { centersByColour: false })).toBe(false)
  expect(isSolved(after(4, 'r'), 'xcenter')).toBe(false)
})

describe.each([4, 5] as const)("the owner's r2 parity alg on %dx", (n) => {
  const PARITY = "r' U2 r U2 r' U2 x r U2 r U2 r U2 r2 U2 x' r' U2"
  const movedWings = (state: CubeState) => [...SPEFFZ].filter((letter) => letterAt(state, 'wing', letter) !== letter)

  test('swaps UFr and DBr, and leaves corners and midges alone', () => {
    const state = after(n, PARITY)
    expect(movedWings(state)).toEqual(['I', 'S'])
    for (const type of ['corner', 'edge'] as const) {
      if (PIECE_TYPES[n].includes(type)) expect(isSolved(state, type)).toBe(true)
    }
  })

  test('also restores the centers when the r slice is a half turn off, as after an odd number of targets', () => {
    // On its own it moves centers, so it is only right in that situation.
    expect(isSolved(after(n, PARITY), 'xcenter')).toBe(false)
    const state = after(n, `r2 ${PARITY}`)
    for (const type of PIECE_TYPES[n]) if (type !== 'wing') expect(isSolved(state, type), type).toBe(true)
    // Only the last target's swap of the buffer DFr with UBr is left.
    expect(movedWings(state)).toEqual(['A', 'U'])
  })
})
