// Lessons are text files in `content`, one per method and language:
//
//   ## parity: Parity          a chapter; ids that start with "tip-" go to the tips
//   Text with `R U R'`, **bold** and {C}, the user's letter for the Speffz position C.
//   {corner:C} is a letter of another piece type.
//   {colour:U} is the colour of the U face as the user holds the cube, {Colour:U} the same at the start of a sentence and
//   {colour:U theNeuter} in another form (COLOUR_FORMS). A colour is never named directly.
//   - list item
//   [Parity](parity)          in a text: a link to another chapter of the same lesson
//   > remark
//   ---                        a thin line, where a new thought starts
//   @basic / @advanced / @end  two ways to do the same
//   @case C | setup | alg      an alg for a target
//   @row R2 | text             a term and what it means
//   @move 5 Rw | text          a small picture of a move on a cube of that size; the text gives its layers and direction to
//                              screen readers. Those that follow each other are in one grid
//   @letters 5                 a picture of the letters of the lesson's pieces, on a cube of that size
//   @letters 4 5               the same, with a switch between the sizes; the first one is shown at first
//   @letters 3 | flat          the same, only as a flat cube
//   @solve scramble | edge memo | corner memo | parity | edge method | corner method
//                              "parity" for the parity alg of the edges; the methods if not those of the lesson
//   @solve scramble | memo     in a lesson for centers or wings: the scramble (4x4 for x-centers and wings, 5x5 for +-centers)
//                              and their memo; for wings, an odd memo is followed by the parity alg
//   @trace ...                 like @solve, but only the scramble is shown, and a picture builds the memo of the lesson's
//                              pieces step by step
//   @link /pairs | Text        a link, also to another website; those that follow each other are shown together
//   @words corner | IVXL | text
//                              a word for each pair of a memo, and a story of the example words, both in English in every
//                              language; for edges a sound too, and no story
//   @scene LNPI | text         the same for the pairs of one spot in a memory palace, in corner words
//   @setup T                   the pictures of a target with a swap alg: setup, swap and undo, always with the app's setup
//   @compare                   in a lesson on OP: a button to the scramble of the chapter, solved letter by letter
//   @more Title                a closed row, up to @end
//   @stage id | Title          something to practise (path.ts), up to the next one or @end. A chapter with stages is only
//                              part of the learning path, not of the lesson opened by itself
//   @fail id | Title           a way to fail (failures.ts), also up to the next one or @end
import { applyMoves, parseMoves, solvedCube, type CubeSize, type MethodId, type PieceType } from '../cube'
import type { Face } from '../cube/geometry.ts'
import type { ColourForm } from '../i18n/colourWords.ts'
import { defaultAlg, findCaseSet, type CaseSet } from '../methods/cases.ts'
import { OP_PARITY } from '../methods/op.ts'
import { J_PERM } from '../methods/threeStyle.ts'
import { caseSteps, loneAlgSteps, type AlgPicture } from '../picture/algSteps.ts'

export type Span =
  | { kind: 'text' | 'bold' | 'alg'; text: string }
  | { kind: 'letters'; type: PieceType; letters: string }
  | { kind: 'chapter'; text: string; chapter: string }
  | { kind: 'colour'; face: Face; form?: ColourForm; isCapital: boolean }
export type Block =
  | { kind: 'text' | 'remark'; spans: Span[] }
  | { kind: 'divider' }
  | { kind: 'list'; items: Span[][] }
  | { kind: 'case'; letter: string; setup: string; alg: string }
  | { kind: 'table'; rows: { term: string; spans: Span[] }[] }
  | { kind: 'moves'; size: CubeSize; moves: { move: string; spans: Span[] }[] }
  | { kind: 'letterPicture'; sizes: CubeSize[]; isFlat: boolean }
  | SolveBlock
  | { kind: 'links'; links: { to: string; text: string }[] }
  | { kind: 'words'; type: 'edge' | 'corner'; memo: string; story?: string; isScene?: boolean }
  | { kind: 'stages' | 'failures'; items: Item[] }
  | { kind: 'setup'; letter: string }
  | { kind: 'compare' }
  | { kind: 'more'; title: string; blocks: Block[] }
  | { kind: 'choice'; basic: Block[]; advanced: Block[] }
/** A part with a title that is opened by itself. */
export type Item = { id: string; title: string; blocks: Block[] }
export type SolveBlock = {
  kind: 'solve'
  scramble: string
  edges: string
  corners: string
  parity: string
  edgeMethod?: MethodId
  cornerMethod?: MethodId
  /** In a lesson for centers or wings, which has only them. */
  pieces?: { type: BigCubeType; memo: string }
  /** With a picture that builds the memo of the lesson's pieces, instead of the memos. */
  isTraced: boolean
}
export type Chapter = Item

const SPAN = /`([^`]+)`|\*\*([^*]+)\*\*|\{(colour|Colour):(\w)(?: (\w+))?\}|\{(?:(\w+):)?([A-X]+)\}|\[([^\]]+)\]\(([\w-]+)\)/g

function readSpans(line: string, type: PieceType): Span[] {
  const spans: Span[] = []
  let end = 0
  for (const match of line.matchAll(SPAN)) {
    if (match.index > end) spans.push({ kind: 'text', text: line.slice(end, match.index) })
    const [all, alg, bold, colour, face, form, other, letters, link, chapter] = match
    if (alg) spans.push({ kind: 'alg', text: alg })
    else if (bold) spans.push({ kind: 'bold', text: bold })
    else if (chapter) spans.push({ kind: 'chapter', text: link, chapter })
    else if (colour) spans.push({ kind: 'colour', face: face as Face, form: form as ColourForm | undefined, isCapital: colour === 'Colour' })
    else spans.push({ kind: 'letters', type: (other as PieceType | undefined) ?? type, letters })
    end = match.index + all.length
  }
  if (end < line.length) spans.push({ kind: 'text', text: line.slice(end) })
  return spans
}

function parseLesson(source: string, type: PieceType): Chapter[] {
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
      else if (name === 'setup') blocks.push({ kind: 'setup', letter: parts[0] })
      else if (name === 'compare') blocks.push({ kind: 'compare' })
      else if (name === 'more') {
        const row = { kind: 'more' as const, title: parts[0], blocks: [] }
        blocks.push(row)
        blocks = row.blocks
      } else if (name === 'letters') blocks.push({ kind: 'letterPicture', sizes: parts[0].split(' ').map(Number) as CubeSize[], isFlat: parts[1] === 'flat' })
      else if (name === 'move') {
        const [size, move] = parts[0].split(' ')
        const last = blocks.at(-1)
        const item = { move, spans: readSpans(parts[1], type) }
        if (last?.kind === 'moves' && last.size === Number(size)) last.moves.push(item)
        else blocks.push({ kind: 'moves', size: Number(size) as CubeSize, moves: [item] })
      } else if (name === 'row') {
        const last = blocks.at(-1)
        const row = { term: parts[0], spans: readSpans(parts[1], type) }
        if (last?.kind === 'table') last.rows.push(row)
        else blocks.push({ kind: 'table', rows: [row] })
      } else if (name === 'link') {
        const last = blocks.at(-1)
        const link = { to: parts[0], text: parts[1] }
        if (last?.kind === 'links') last.links.push(link)
        else blocks.push({ kind: 'links', links: [link] })
      } else if (name === 'words') {
        blocks.push({ kind: 'words', type: parts[0] as 'edge' | 'corner', memo: parts[1], story: parts[2] })
      } else if (name === 'scene') {
        blocks.push({ kind: 'words', type: 'corner', memo: parts[0], story: parts[1], isScene: true })
      } else if (name === 'stage' || name === 'fail') {
        const kind = name === 'stage' ? 'stages' : 'failures'
        const whole = chapters.at(-1)!.blocks
        const last = whole.at(-1)
        const item: Item = { id: parts[0], title: parts[1], blocks: [] }
        if (last?.kind === kind) last.items.push(item)
        else whole.push({ kind, items: [item] })
        blocks = item.blocks
      } else if ((name === 'solve' || name === 'trace') && (type === 'xcenter' || type === 'tcenter' || type === 'wing')) {
        blocks.push({ kind: 'solve', scramble: parts[0], edges: '', corners: '', parity: '', pieces: { type, memo: parts[1] }, isTraced: name === 'trace' })
      } else if (name === 'solve' || name === 'trace') {
        const [scramble, edges, corners, parity = '', edgeMethod, cornerMethod] = parts
        blocks.push({
          kind: 'solve',
          scramble,
          edges,
          corners,
          parity,
          isTraced: name === 'trace',
          ...(edgeMethod && { edgeMethod: edgeMethod as MethodId }),
          ...(cornerMethod && { cornerMethod: cornerMethod as MethodId }),
        })
      } else throw new Error(`Unknown line in a lesson: ${line}`)
    } else if (line === '---') blocks.push({ kind: 'divider' })
    else if (line.startsWith('- ')) {
      const last = blocks.at(-1)
      const item = readSpans(line.slice(2), type)
      if (last?.kind === 'list') last.items.push(item)
      else blocks.push({ kind: 'list', items: [item] })
    } else if (line.startsWith('> ')) blocks.push({ kind: 'remark', spans: readSpans(line.slice(2), type) })
    else blocks.push({ kind: 'text', spans: readSpans(line, type) })
  }
  return chapters
}

/** The whole alg of a target, as it is written in a lesson. */
export const caseText = ({ setup, alg }: Extract<Block, { kind: 'case' }>) => (setup ? `[${setup}: ${alg}]` : alg)

/** What an alg for a target, or one that stands alone in a paragraph, does on the cube. `null` without one. */
export function blockPicture(set: CaseSet, block: Block): AlgPicture | null {
  if (block.kind === 'case') return caseSteps(set, block.letter, { text: caseText(block), isSetup: false })
  if (block.kind !== 'text' || block.spans.length !== 1 || block.spans[0].kind !== 'alg') return null
  return loneAlgSteps(set, block.spans[0].text)
}

/** Of a `setup` block, whatever own algs there are. */
export const setupPicture = (set: CaseSet, letter: string) => caseSteps(set, letter, defaultAlg(set, letter))

/** The first block of a chapter that has a picture of an alg. */
export function firstPicture(set: CaseSet, blocks: Block[]): Block | undefined {
  for (const block of blocks) {
    const found = block.kind === 'choice' ? firstPicture(set, [...block.basic, ...block.advanced]) : blockPicture(set, block) ? block : undefined
    if (found) return found
  }
}

export type SolveStep = { kind: 'edges' | 'corners' | 'xcenters' | 'tcenters' | 'wings'; memo: string; method: MethodId } | { kind: 'parity'; alg: string }

/** The piece type of a step with a memo. */
export const STEP_TYPES = { edges: 'edge', corners: 'corner', xcenters: 'xcenter', tcenters: 'tcenter', wings: 'wing' } as const satisfies Record<string, PieceType>
type BigCubeType = 'xcenter' | 'tcenter' | 'wing'
/** The only method of each big-cube piece type. */
const BIG_CUBE_METHODS = { xcenter: 'u2', tcenter: 'u2', wing: 'r2' } as const satisfies Record<BigCubeType, MethodId>

/** The order in which an example is solved. Without a method of their own, its pieces are solved by that of the lesson, or OP. */
export function solveSteps(block: SolveBlock, lesson: { type: PieceType; method: MethodId }): SolveStep[] {
  const { edges, corners, parity } = block
  if (block.pieces) {
    const { type, memo } = block.pieces
    const method = BIG_CUBE_METHODS[type]
    // Centers add their closing target to the memo; wings end an odd memo with the parity alg.
    const isOdd = type === 'wing' && memo.replaceAll(' ', '').length % 2 === 1
    return [{ kind: `${type}s`, memo, method }, ...(isOdd ? [{ kind: 'parity' as const, alg: findCaseSet(type, method)!.parity! }] : [])]
  }
  const edgeMethod = block.edgeMethod ?? (lesson.type === 'edge' ? lesson.method : 'op')
  const cornerMethod = block.cornerMethod ?? (lesson.type === 'corner' ? lesson.method : 'op')
  const edgeStep: SolveStep = { kind: 'edges', memo: edges, method: edgeMethod }
  const cornerStep: SolveStep = { kind: 'corners', memo: corners, method: cornerMethod }
  const parityStep: SolveStep[] = parity ? [{ kind: 'parity', alg: findCaseSet('edge', edgeMethod)!.parity! }] : []
  // With Orozco and 3-style corners, after an odd number of them UFR and UBR have changed places.
  if (cornerMethod !== 'orozco' && cornerMethod !== '3style') return [edgeStep, ...parityStep, cornerStep]
  // The last T-perm swaps them back.
  if (edgeMethod === 'op') return [cornerStep, edgeStep]
  const isOdd = corners.replaceAll(' ', '').length % 2 === 1
  // M2's parity alg leaves UB and UL swapped too, and the parity alg of OP swaps both pairs back. Without it, UF and UR
  // are swapped, by 3-style edges or by the memo for M2, and that takes the J-perm.
  return [edgeStep, ...parityStep, cornerStep, ...(isOdd ? [{ kind: 'parity' as const, alg: parity ? OP_PARITY : J_PERM }] : [])]
}

/** The scrambled cube of an example, and its memo for the pieces of the lesson. */
export function tracedMemo(block: SolveBlock, { type, method, size }: CaseSet) {
  const step = solveSteps(block, { type, method }).find((one) => one.kind !== 'parity' && STEP_TYPES[one.kind] === type)
  if (!step || step.kind === 'parity') throw new Error('No memo')
  return { state: applyMoves(solvedCube(size), parseMoves(block.scramble, size)), type, method: step.method, memo: step.memo }
}

/** What is solved letter by letter in a lesson on OP: the example of "Memorizing". */
export function firstSolve(type: 'corner' | 'edge') {
  const block = getLesson(`${type}/op`, 'en')!.all.find(({ id }) => id === 'tracing')!.blocks.find(({ kind }) => kind === 'solve') as SolveBlock
  return { scramble: block.scramble, edges: block.edges, corners: block.corners }
}

const files = import.meta.glob<string>('./content/*.md', { query: '?raw', import: 'default', eager: true })

/** Whether a chapter is practice, which only the learning path shows. */
export const isPractice = ({ blocks }: Chapter) => blocks.some(({ kind }) => kind === 'stages')

/**
 * `name` is a case set id, or a page such as "letters". `null` if there is no lesson yet. `chapters` are for looking
 * something up, `all` has the practice too.
 */
export function getLesson(name: string, language: string): { chapters: Chapter[]; all: Chapter[]; tips: Chapter[] } | null {
  const source = files[`./content/${name.replace('/', '-')}.${language}.md`]
  if (source === undefined) return null
  const parsed = parseLesson(source, name.includes('/') ? (name.split('/')[0] as PieceType) : 'edge')
  const isTip = ({ id }: Chapter) => id.startsWith('tip-')
  const all = parsed.filter((chapter) => !isTip(chapter))
  return { chapters: all.filter((chapter) => !isPractice(chapter)), all, tips: parsed.filter(isTip) }
}
