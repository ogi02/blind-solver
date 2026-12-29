// Cells of a spreadsheet, pasted or from a CSV file.

/**
 * Splits CSV or pasted spreadsheet cells. Separators inside quotes or brackets do not split, so that
 * `AB, [R, U]` is two fields without any quotes. Tabs always split, and a line with a bracket that is
 * not closed is split again without brackets, so that one broken cell cannot take the next ones with it.
 * With `isWords`, brackets are ordinary characters, and so are quotes that are not around a whole cell.
 */
export function splitRows(text: string, separator: string, isWords = false): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let depth = 0
  let isQuoted = false
  let rowStart = 0
  let ignoresBrackets = false
  // Ends with a line break, so that the last line is checked like the others.
  const input = `${text.replace(/^\uFEFF/, '')}\n`
  const inQuotes = separator === '\t' ? '[^"\\t]*' : '[^"]*'
  const quotedCell = new RegExp(`"${inQuotes}(?:""${inQuotes})*" *(?=[${separator}\\r\\n])`, 'y')
  const opensQuotes = (at: number) => {
    quotedCell.lastIndex = at
    return !isWords || quotedCell.test(input)
  }
  for (let i = 0; i < input.length; i++) {
    const char = input[i]
    if (isQuoted) {
      if (char === '"' && input[i + 1] === '"') {
        field += '"'
        i++
      } else if (char === '"') isQuoted = false
      else field += char
    } else if (char === '"' && !field.trim() && opensQuotes(i)) {
      isQuoted = true
      field = ''
    } else if (char === separator && (depth === 0 || ignoresBrackets || separator === '\t')) {
      row.push(field.trim())
      field = ''
    } else if ((char === '\r' || char === '\n') && depth > 0 && !ignoresBrackets) {
      // Again from the start of the line.
      i = rowStart - 1
      row = []
      field = ''
      depth = 0
      ignoresBrackets = true
    } else if (char === '\r' || char === '\n') {
      if (char === '\r' && input[i + 1] === '\n') i++
      row.push(field.trim())
      rows.push(row)
      row = []
      field = ''
      depth = 0
      rowStart = i + 1
      ignoresBrackets = false
    } else {
      if (!isWords && (char === '[' || char === '(')) depth++
      if ((char === ']' || char === ')') && depth > 0) depth--
      field += char
    }
  }
  if (field.trim() || row.length > 0) rows.push([...row, field.trim()])
  return rows.filter((fields) => fields.some(Boolean))
}
