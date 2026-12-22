import { describe, expect, test } from 'vitest'
import { AlgError, countMoves, displayAlg, formatAlg, invert, invertNodes, mirror, parseAlg, parseMoves, simplify } from './alg'
import type { CubeSize } from './geometry'

const expanded = (text: string, n: CubeSize = 3) => formatAlg(parseMoves(text, n), n)
const errorOf = (text: string, n: CubeSize = 3) => {
  try {
    parseAlg(text, n)
  } catch (error) {
    if (error instanceof AlgError) return `${error.code}@${error.position}`
    throw error
  }
  return 'no error'
}

describe('parsing', () => {
  test.each([
    ["R U2 R'", "R U2 R'"],
    ["RUR'U'", "R U R' U'"],
    ["R2' U'2 F3", "R2 U2 F'"],
    ['R’ U′ F` D´', "R' U' F' D'"],
    ['(R U)3', 'R U R U R U'],
    ['(R U)3R', 'R U R U R U R'],
    ['R2R', 'R2 R'],
    ["R'2 R", 'R2 R'],
    ["(R U)2'", "U' R' U' R'"],
    ['[R, U]', "R U R' U'"],
    ["[R, U]'", "U R U' R'"],
    ["[R: U]'", "R U' R'"],
    ["[U: [R D R', U2]]", "U R D R' U2 R D' R' U2 U'"],
    ['[R;U]', "R U R'"],
    [' \n ', ''],
  ])('%j expands to %j', (text, result) => {
    expect(expanded(text)).toBe(result)
  })

  test.each<[string, CubeSize, string]>([
    ['R Q', 3, 'unexpected-character@2'],
    ['R4', 3, 'invalid-amount@1'],
    ['R0', 3, 'invalid-amount@1'],
    ["R2'2", 3, 'invalid-amount@1'],
    ['U M', 4, 'move-not-on-this-cube@2'],
    ['3Rw', 3, 'move-not-on-this-cube@0'],
    ['4Rw', 4, 'move-not-on-this-cube@0'],
    ['R 3r', 5, 'ambiguous-move@2'],
    ["U'3Rw", 5, 'ambiguous-move@2'],
    ["R'2R", 5, 'ambiguous-move@2'],
    ['R3Rw', 5, 'ambiguous-move@1'],
    ['U 2x', 5, 'unexpected-character@2'],
    ['2M', 5, 'unexpected-character@0'],
    ['()100000000', 3, 'empty-part@1'],
    ['R (( )9)999999999999', 3, 'empty-part@5'],
    ['R (U R', 3, 'unclosed-bracket@2'],
    ['[R, U', 3, 'unclosed-bracket@0'],
    ['R U)', 3, 'unmatched-bracket@3'],
    ['[R, U)', 3, 'unmatched-bracket@5'],
    ['(R U]', 3, 'unmatched-bracket@4'],
    ['[R U]', 3, 'missing-separator@4'],
    ['R, U', 3, 'unexpected-character@1'],
    ['[, U]', 3, 'empty-part@1'],
    ['[R, ]', 3, 'empty-part@4'],
    ['((R U)99)99', 3, 'too-long@0'],
    ['('.repeat(5000), 3, 'too-long@50'],
  ])('%j on %d reports %s', (text, n, error) => {
    expect(errorOf(text, n)).toBe(error)
  })

  test('keeps brackets when formatting', () => {
    const text = "[U: [R D R', U2]] (R U)2"
    expect(formatAlg(parseAlg(text, 3), 3)).toBe(text)
    expect(formatAlg(invertNodes(parseAlg(text, 3)), 3)).toBe("(U' R')2 [U: [U2, R D R']]")
  })
})

test('writes inner slices in either style', () => {
  const nodes = parseAlg("r 2U' Rw 3R", 5)
  expect(formatAlg(nodes, 5)).toBe("r u' Rw 3R")
  expect(formatAlg(nodes, 5, '2R')).toBe("2R 2U' Rw 3R")
  // On 3x3 `r` is a wide move, so it keeps its name.
  expect(formatAlg(parseAlg('r', 3), 3, '2R')).toBe('r')
})

test.each<[string, CubeSize, string]>([
  ['R R', 3, 'R2'],
  ["R R'", 3, ''],
  ["U D U'", 3, 'D'],
  ["R U U' R", 3, 'R2'],
  ["R U R'", 3, "R U R'"],
  ["r 2R'", 4, ''],
  ["R r R'", 4, 'r'],
  ['3R M', 5, ''],
  ['2R 3L', 4, ''],
  ['M 2R', 3, ''],
  ["L 4R'", 5, 'L 4R\''],
  ['r 3L2', 4, "r'"],
  ['x R', 3, 'x R'],
])('simplifies %j on %d to %j', (text, n, result) => {
  expect(formatAlg(simplify(parseMoves(text, n), n), n)).toBe(result)
})

test('inverts and mirrors', () => {
  const moves = parseMoves("R U' Fw2 M r x y", 5)
  expect(formatAlg(invert(moves), 5)).toBe("y' x' r' M' Fw2 U R'")
  expect(formatAlg(mirror(moves, 'M'), 5)).toBe("L' U Fw2 M l' x y'")
  expect(formatAlg(mirror(moves, 'S'), 5)).toBe("R' U Bw2 M' r' x' y'")
  expect(mirror(mirror(moves, 'M'), 'M')).toEqual(moves)
  expect(mirror(mirror(moves, 'S'), 'S')).toEqual(moves)
})

test('counts moves', () => {
  expect(countMoves(parseMoves("x M' U2 M U2", 3), 3)).toBe(4)
  expect(countMoves(parseMoves("x M' U2 M U2", 3), 3, 'HTM')).toBe(6)
  expect(countMoves(parseMoves('2R r', 3), 3, 'HTM')).toBe(3)
  expect(countMoves(parseMoves('r Rw M', 5), 5, 'HTM')).toBe(3)
})

describe('displayAlg', () => {
  test('writes the inner slices of big cubes in the chosen style', () => {
    expect(displayAlg("[U' r U, r2]", 4, '2R')).toBe("[U' 2R U, 2R2]")
    expect(displayAlg("l' U2 (r U')2 r2", 5, '2R')).toBe("2L' U2 (2R U')2 2R2")
    expect(displayAlg("[d': [r2, U' l2 U]]", 5, '2R')).toBe("[2D': [2R2, U' 2L2 U]]")
    expect(displayAlg("2R U 2L'", 4, 'r')).toBe("r U l'")
  })

  test('leaves wide moves, middle slices, the third layer and the 3x3 alone', () => {
    expect(displayAlg("Rw U 3R M' E S2", 5, '2R')).toBe("Rw U 3R M' E S2")
    expect(displayAlg("r U R' U' r' F R F'", 3, '2R')).toBe("r U R' U' r' F R F'")
  })

  test('leaves text that is not an alg as it is', () => {
    expect(displayAlg('r2 ...', 4, '2R')).toBe('r2 ...')
  })
})
