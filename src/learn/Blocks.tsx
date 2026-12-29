// How the parts of a lesson look.
import { Fragment, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { SegmentedControl } from '../components/controls.tsx'
import { Disclosure } from '../components/Disclosure.tsx'
import { ExternalLink } from '../components/ExternalLink.tsx'
import { displayAlg, methodOf, stickerName, toDisplay, type CubeSize, type PieceType } from '../cube'
import { capitalized } from '../i18n/colourWords.ts'
import { findCaseSet, type CaseSet } from '../methods/cases.ts'
import { AlgPicture, AlgPictureToggle } from '../picture/AlgPicture.tsx'
import { useColourWord } from '../picture/colours.ts'
import { LetterPicture, LetterPictures } from '../picture/LetterPicture.tsx'
import { AdjustedLabel, AdjustedMemo } from '../picture/Memo.tsx'
import { MemoPicture } from '../picture/MemoPicture.tsx'
import { MovePicture } from '../picture/MovePicture.tsx'
import { pairsOf } from '../pairs/examples.ts'
import { PairWords } from '../pairs/PairWords.tsx'
import { useUserSettings } from '../settings/store.ts'
import { useOrigin } from '../shell/origin.ts'
import { PlaceScope } from '../shell/PlaceScope.tsx'
import { usePlaceState } from '../shell/usePlace.ts'
import { Checklist } from './Checklist.tsx'
import { CompareLink } from './CompareLink.tsx'
import { Failures } from './Failures.tsx'
import { blockPicture, caseText, firstPicture, setupPicture, solveSteps, STEP_TYPES, tracedMemo, type Block, type SolveBlock, type Span } from './lesson.ts'
import { textLink } from './LettersLink.tsx'
import { UseThisOne } from './UseThisOne.tsx'

/**
 * Breaks between moves, and inside them only when nothing else fits. With the `size` of a big cube, the inner slices
 * are in the user's slice style.
 */
export function Alg({ children, className = '', size = 3 }: { children: string; className?: string; size?: CubeSize }) {
  const [{ sliceStyle }] = useUserSettings()
  return (
    <span lang="en" translate="no" className={`font-mono wrap-anywhere [word-spacing:-0.15em] ${className}`}>
      {displayAlg(children, size, sliceStyle)}
    </span>
  )
}

function useColourText() {
  const colourWord = useColourWord()
  return ({ face, form, isCapital }: Extract<Span, { kind: 'colour' }>) => {
    const word = colourWord(face, form)
    return isCapital ? capitalized(word) : word
  }
}

/** The header still leads back to where the lesson was opened from, as after "Next". */
function ChapterLink({ chapter, text }: { chapter: string; text: string }) {
  const { from, backState } = useOrigin()
  return (
    // Easier to tap, without making the line higher.
    <Link to={`?chapter=${chapter}`} state={{ keepFocus: true, from, backState }} className="-my-3 inline-block py-3 font-semibold text-accent-text">
      {text}
    </Link>
  )
}

function Spans({ spans, size }: { spans: Span[]; size?: CubeSize }) {
  const colourText = useColourText()
  const [{ letters }] = useUserSettings()
  return spans.map((span, index) => {
    if (span.kind === 'letters') {
      return (
        <Alg key={index} className="font-bold text-accent-text">
          {toDisplay(span.letters, letters)}
        </Alg>
      )
    }
    if (span.kind === 'colour') return <Fragment key={index}>{colourText(span)}</Fragment>
    if (span.kind === 'chapter') return <ChapterLink key={index} {...span} />
    if (span.kind === 'bold') return <strong key={index}>{span.text}</strong>
    if (span.kind === 'alg') return <Alg key={index} className="font-semibold" size={size}>{span.text}</Alg>
    return <Fragment key={index}>{span.text}</Fragment>
  })
}

/** One target, or a pair of them, with its alg, also used by the table of all algs. */
export function CaseText({ type, size = 3, letter, children }: { type: PieceType; size?: CubeSize; letter: string; children: ReactNode }) {
  const [{ letters }] = useUserSettings()
  return (
    <>
      <span className={`flex shrink-0 flex-col ${letter.length > 1 ? 'w-15' : 'w-11'}`}>
        <span className="font-mono text-lg leading-6 font-bold text-accent-text">{toDisplay(letter, letters)}</span>
        <span className="font-mono text-xs text-muted">{[...letter].map((one) => stickerName(size, type, one)).join(' ')}</span>
      </span>
      <span className="min-w-0 flex-1 text-[15px]">{children}</span>
    </>
  )
}

const inPairs = (memo: string) => pairsOf(memo).join(' ')

/** The scramble and what solves it. Above a memo picture only the scramble: the memo is for the reader to find. */
function Solve({ block, set }: { block: SolveBlock; set?: CaseSet }) {
  const { t } = useTranslation()
  const [{ letters, showAdjustedLetters }] = useUserSettings()
  const memo = (text: string) => toDisplay(text.replaceAll(' ', ''), letters)
  const steps = block.isTraced ? [] : solveSteps(block, set ?? { type: 'edge', method: 'op' })
  return (
    <dl className="flex flex-col gap-2.5 rounded-card border border-border bg-surface px-4 py-3.5">
      <div>
        <dt className="text-xs text-muted">{t('learn.scramble')}</dt>
        <dd className="font-semibold">
          <Alg size={set?.size}>{block.scramble}</Alg>
        </dd>
      </div>
      {steps.map((step, index) => {
        if (step.kind === 'parity') return (
          <div key={index}>
            <dt className="text-sm">{t('learn.parityAlg')}</dt>
            <dd className="text-sm">
              <Alg size={set?.size}>{step.alg}</Alg>
            </dd>
          </div>
        )
        const stepSet = findCaseSet(STEP_TYPES[step.kind], step.method)
        return (
          <Fragment key={index}>
            <div>
              <dt className="text-xs text-muted">{t(`learn.${step.kind}`)}</dt>
              <dd className="text-lg font-bold text-accent-text">
                <Alg className="[word-spacing:0]">{inPairs(memo(step.memo))}</Alg>
              </dd>
            </div>
            {stepSet?.secondTarget && showAdjustedLetters && (
              <div>
                <dt className="text-xs text-muted"><AdjustedLabel type={stepSet.type} /></dt>
                <dd lang="en" translate="no" className="font-mono text-lg font-bold">
                  <AdjustedMemo memo={step.memo.replaceAll(' ', '')} set={stepSet} />
                </dd>
              </div>
            )}
          </Fragment>
        )
      })}
    </dl>
  )
}

function Choice({ block, ...rest }: { block: Extract<Block, { kind: 'choice' }>; type: PieceType; set?: CaseSet; opened?: Block }) {
  const { t } = useTranslation()
  const [way, setWay] = usePlaceState<'basic' | 'advanced'>('way', 'basic')
  return (
    <>
      <div className="self-start">
        <SegmentedControl
          label={t('learn.ways')}
          options={[
            { value: 'basic', label: t('learn.basic') },
            { value: 'advanced', label: t('learn.advanced') },
          ]}
          value={way}
          onChange={setWay}
        />
      </div>
      <PlaceScope key={way} name={way}>
        <Blocks blocks={block[way]} {...rest} />
      </PlaceScope>
    </>
  )
}

/** Closed at first. */
function More({ title, children }: { title: string; children: ReactNode }) {
  const [isOpen, setOpen] = usePlaceState('open', false)
  return (
    <Disclosure title={title} isOpen={isOpen} onToggle={setOpen}>
      <div className="flex flex-col gap-3 px-3.5 py-3">{children}</div>
    </Disclosure>
  )
}

function Moves({ size, moves }: Extract<Block, { kind: 'moves' }>) {
  const colourText = useColourText()
  return (
    // On a phone the thin layers of a big cube need larger pictures.
    <ul className={`grid max-w-xl gap-1 ${size === 3 ? 'grid-cols-6' : 'grid-cols-4 md:grid-cols-6'}`}>
      {moves.map(({ move, spans }) => (
        <li key={move} className="text-center">
          <MovePicture size={size} move={move} label={spans.map((span) => (span.kind === 'colour' ? colourText(span) : 'text' in span ? span.text : span.letters)).join('')} />
          <Alg className="font-bold text-accent-text" size={size}>{move}</Alg>
        </li>
      ))}
    </ul>
  )
}

function Links({ links }: Extract<Block, { kind: 'links' }>) {
  const { pathname, search } = useLocation()
  const { from, backState, own } = useOrigin()
  return (
    <ul className="flex flex-wrap gap-x-5">
      {links.map(({ to, text }) => (
        <li key={to}>
          {to.startsWith('https:') ? (
            <ExternalLink to={to}>{text}</ExternalLink>
          ) : (
            // A link to where the reader came from is a way back.
            <Link to={to} state={to === from ? backState : { from: pathname + search, backState: own }} className={textLink}>
              {text}
            </Link>
          )}
        </li>
      ))}
    </ul>
  )
}

function BlockPicture({ block, set, opened }: { block: Block; set?: CaseSet; opened?: Block }) {
  const picture = set && blockPicture(set, block)
  return picture ? <AlgPictureToggle picture={picture} isOpen={block === opened} /> : null
}

/**
 * `type` is what the letters without a piece type stand for, `set` the method of the lesson. The alg picture of `opened`
 * is open from the start: the first one of the chapter. `size` is the cube that the algs are for.
 */
export function Blocks({ blocks, type, set, size = set?.size, opened = set && firstPicture(set, blocks) }: { blocks: Block[]; type: PieceType; set?: CaseSet; size?: CubeSize; opened?: Block }) {
  const show = (block: Block) => {
    switch (block.kind) {
      case 'text': {
        const isAlgAlone = block.spans.length === 1 && block.spans[0].kind === 'alg'
        return (
          <>
            <p className={isAlgAlone ? 'rounded-card border border-border bg-surface px-4 py-3.5' : ''}>
              <Spans spans={block.spans} size={size} />
            </p>
            <BlockPicture block={block} set={set} opened={opened} />
          </>
        )
      }
      case 'remark':
        return (
          <p className="rounded-card bg-surface-2 px-4 py-3 text-sm leading-[21px] wrap-break-word">
            <Spans spans={block.spans} size={size} />
          </p>
        )
      case 'divider':
        return <hr aria-hidden="true" className="my-1 border-border" />
      case 'list':
        return (
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            {block.items.map((spans, item) => (
              <li key={item}>
                <Spans spans={spans} size={size} />
              </li>
            ))}
          </ul>
        )
      case 'case':
        return (
          <>
            <div className="rounded-card border border-border bg-surface px-3.5 py-2.5">
              <div className="flex items-center gap-3">
                <CaseText type={type} size={size} letter={block.letter}>
                  <Alg className="font-semibold" size={size}>{caseText(block)}</Alg>
                </CaseText>
              </div>
              <UseThisOne letter={block.letter} text={caseText(block)} />
            </div>
            <BlockPicture block={block} set={set} opened={opened} />
          </>
        )
      case 'setup': {
        const picture = set && setupPicture(set, block.letter)
        return picture && <AlgPicture picture={picture} />
      }
      case 'compare':
        return <CompareLink step={type === 'corner' ? 'corners' : 'edges'} />
      case 'more':
        return (
          <More title={block.title}>
            <Blocks blocks={block.blocks} type={type} set={set} />
          </More>
        )
      case 'table':
        return (
          <dl className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
            {block.rows.map(({ term, spans }) => (
              <div key={term} className="flex gap-3.5 px-3.5 py-3">
                <dt className="w-26 shrink-0">
                  <Alg className="font-bold text-accent-text" size={size}>{term}</Alg>
                </dt>
                <dd className="min-w-0 flex-1 text-[15px]">
                  <Spans spans={spans} size={size} />
                </dd>
              </div>
            ))}
          </dl>
        )
      case 'moves':
        return <Moves {...block} />
      case 'letterPicture':
        return block.isFlat && set ? (
          // The text next to it is about the buffer.
          <LetterPicture size={block.sizes[0]} type={type} start={methodOf(type, set.method).buffer} isFlat />
        ) : (
          <LetterPictures sizes={block.sizes} type={type} />
        )
      case 'solve':
        return (
          <>
            <Solve block={block} set={set} />
            {block.isTraced && set && <MemoPicture {...tracedMemo(block, set)} />}
          </>
        )
      case 'links':
        return <Links {...block} />
      case 'words':
        return <PairWords type={block.type} memo={block.memo} story={block.story} isScene={block.isScene} />
      case 'stages':
      case 'failures': {
        const List = block.kind === 'stages' ? Checklist : Failures
        return <List items={block.items.map(({ id, title, blocks }) => ({ id, title, body: <PlaceScope name={id}><Blocks blocks={blocks} type={type} set={set} /></PlaceScope> }))} />
      }
      case 'choice':
        return <Choice block={block} type={type} set={set} opened={opened} />
    }
  }
  return blocks.map((block, index) => (
    <PlaceScope key={index} name={index}>
      {show(block)}
    </PlaceScope>
  ))
}
