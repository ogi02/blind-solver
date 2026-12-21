// Lessons are text files in `content`, one per method and language:
//
//   ## parity: Parity          a chapter; ids that start with "tip-" go to the tips
//   Text with `R U R'`, **bold** and {C}, the user's letter for the Speffz position C.
//   {corner:C} is a letter of another piece type.
//   - list item
//   > remark
//   @basic / @advanced / @end  two ways to do the same
//   @case C | setup | alg      an alg for a target
//   @row R2 | text             a term and what it means
//   @solve scramble | edge memo | corner memo | parity
import type { PieceType } from '../cube'

export type Span =
  | { kind: 'text' | 'bold' | 'alg'; text: string }
  | { kind: 'letters'; type: PieceType; letters: string }
export type Block =
  | { kind: 'text' | 'remark'; spans: Span[] }
  | { kind: 'list'; items: Span[][] }
  | { kind: 'case'; letter: string; setup: string; alg: string }
  | { kind: 'table'; rows: { term: string; spans: Span[] }[] }
  | { kind: 'solve'; scramble: string; edges: string; corners: string; parity: string }
  | { kind: 'choice'; basic: Block[]; advanced: Block[] }
export type Chapter = { id: string; title: string; blocks: Block[] }

const SPAN = /`([^`]+)`|\*\*([^*]+)\*\*|\{(?:(\w+):)?([A-X]+)\}/g

function readSpans(line: string, type: PieceType): Span[] {
  const spans: Span[] = []
  let end = 0
  for (const match of line.matchAll(SPAN)) {
    if (match.index > end) spans.push({ kind: 'text', text: line.slice(end, match.index) })
    const [all, alg, bold, other, letters] = match
    if (alg) spans.push({ kind: 'alg', text: alg })
    else if (bold) spans.push({ kind: 'bold', text: bold })
    else spans.push({ kind: 'letters', type: (other as PieceType | undefined) ?? type, letters })
    end = match.index + all.length
  }
  if (end < line.length) spans.push({ kind: 'text', text: line.slice(end) })
  return spans
}

export function parseLesson(source: string, type: PieceType): Chapter[] {
  const chapters: Chapter[] = []
  let choice: Extract<Block, { kind: 'choice' }> | null = null
  let blocks: Block[] = []
  for (const line of source.split(/\r?\n/).map((text) => text.trim())) {
    if (!line) continue
    const heading = /^## ([\w-]+): (.+)$/.exec(line)
    if (heading) {
      blocks = []
      chapters.push({ id: heading[1], title: heading[2], blocks })
    } else if (line.startsWith('@')) {
      const [, name, rest] = /^@(\w+) ?(.*)$/.exec(line)!
      const parts = rest.split('|').map((part) => part.trim())
      if (name === 'basic') {
        choice = { kind: 'choice', basic: [], advanced: [] }
        blocks.push(choice)
        blocks = choice.basic
      } else if (name === 'advanced' && choice) blocks = choice.advanced
      else if (name === 'end') blocks = chapters.at(-1)!.blocks
      else if (name === 'case') blocks.push({ kind: 'case', letter: parts[0], setup: parts[1], alg: parts[2] })
      else if (name === 'row') {
        const last = blocks.at(-1)
        const row = { term: parts[0], spans: readSpans(parts[1], type) }
        if (last?.kind === 'table') last.rows.push(row)
        else blocks.push({ kind: 'table', rows: [row] })
      } else if (name === 'solve') {
        const [scramble, edges, corners, parity = ''] = parts
        blocks.push({ kind: 'solve', scramble, edges, corners, parity })
      } else throw new Error(`Unknown line in a lesson: ${line}`)
    } else if (line.startsWith('- ')) {
      const last = blocks.at(-1)
      const item = readSpans(line.slice(2), type)
      if (last?.kind === 'list') last.items.push(item)
      else blocks.push({ kind: 'list', items: [item] })
    } else if (line.startsWith('> ')) blocks.push({ kind: 'remark', spans: readSpans(line.slice(2), type) })
    else blocks.push({ kind: 'text', spans: readSpans(line, type) })
  }
  return chapters
}

const files = import.meta.glob<string>('./content/*.md', { query: '?raw', import: 'default', eager: true })

/** `name` is a case set id or "notation". `null` if there is no lesson yet. */
export function getLesson(name: string, language: string): { chapters: Chapter[]; tips: Chapter[] } | null {
  const source = files[`./content/${name.replace('/', '-')}.${language}.md`]
  if (source === undefined) return null
  const all = parseLesson(source, name === 'notation' ? 'edge' : (name.split('/')[0] as PieceType))
  const isTip = ({ id }: Chapter) => id.startsWith('tip-')
  return { chapters: all.filter((chapter) => !isTip(chapter)), tips: all.filter(isTip) }
}
