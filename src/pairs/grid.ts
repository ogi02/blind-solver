// Reading letter pairs from a grid: first letters down the side, second letters across the top.
import { splitRows } from '../data/table.ts'
import { cleanWord } from './pairs.ts'

/** A word with the letters of its row and column as the grid has them, in capitals. Empty where the grid has none. */
export type GridCell = { row: string; column: string; word: string; rowIndex: number; columnIndex: number }

/** Titles above the grid can take up to this many rows. */
const MAX_TITLES = 10

const isLetter = (cell: string) => /^\p{L}$/u.test(cell)
/** Two single letters or more after the first cell, and nothing else. */
const isHeader = ([, ...cells]: string[]) => cells.filter(Boolean).length >= 2 && cells.every((cell) => !cell || isLetter(cell))
/** "AB" or "AB word", but also a title such as "My pairs". */
const looksListed = ([first]: string[]) => /^\p{L}{2}(?![\p{L}\p{N}'’])/u.test(first)
/** Dashes, dots and the like, as on the diagonal. Not emoji. */
const isBlank = (cell: string) => /^[\p{P}\p{Sm}\p{Sk}\p{Cf}\s]*$/u.test(cell)

/** The grid from its header on, or `null` if these rows are a list. */
function findGrid(rows: string[][]): string[][] | null {
  const header = rows.slice(0, MAX_TITLES + 1).findIndex(isHeader)
  if (header < 0) return null
  const body = rows.slice(header + 1)
  const lettered = body.filter(([first]) => isLetter(first)).length
  const listed = body.filter(looksListed).length
  // "AB, x, y" in a list, with a word and a note of one letter, looks like a header. The rows below tell.
  const isAmbiguous = rows.slice(0, header + 1).some(looksListed)
  if (isAmbiguous ? lettered === 0 || listed > 0 : listed > lettered) return null
  return rows.slice(header)
}

/** Without empty columns on the left, which a selection in a spreadsheet can include. */
function trimLeft(grid: string[][]): string[][] {
  if (grid.some(([first]) => first) || isLetter(grid[0][1])) return grid
  return trimLeft(grid.map((cells) => cells.slice(1)))
}

/** The words of a grid, or `null` if the text is not one. */
export function readGrid(text: string): GridCell[] | null {
  for (const separator of ['\t', ';', ',']) {
    if (!text.includes(separator)) continue
    const rows = splitRows(text, separator, true).map((cells) =>
      // Excel puts a whole row in one cell when it expects another separator.
      cells[0].includes(separator) && !cells.slice(1).some(Boolean) ? splitRows(cells[0], separator, true)[0] ?? [''] : cells,
    )
    const found = findGrid(rows)
    if (!found) continue
    let columns: string[] = []
    return trimLeft(found).flatMap((cells, rowIndex): GridCell[] => {
      const [row, ...words] = cells
      // Also a second header, of a grid in two parts below each other.
      if (rowIndex === 0 || (isHeader(cells) && !isLetter(row))) {
        columns = words
        return []
      }
      return words.flatMap((cell, columnIndex) => {
        if (isBlank(cell)) return []
        return [{ row: row.toUpperCase(), column: (columns[columnIndex] ?? '').toUpperCase(), word: cleanWord(cell), rowIndex, columnIndex }]
      })
    })
  }
  return null
}
