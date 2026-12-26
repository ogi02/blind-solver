import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { secondaryButton } from '../components/controls.tsx'
import { formatAlg, stickerOfLetter } from '../cube'
import { Alg } from '../learn/Blocks.tsx'
import { CubePair } from '../picture/Steps.tsx'
import { usePlaceNames } from '../picture/usePlaceNames.ts'
import { OpMoves } from './SolvingStep.tsx'
import { likelyMistakes, swapName, type Mistake, type SolvingStep } from './steps.ts'

const PLAIN = () => ({})

/** What the cube looks like after each likely mistake with this step, and the moves that put it right. */
export function Help({ step, onStartAgain }: { step: SolvingStep; onStartAgain: () => void }) {
  const { t } = useTranslation()
  const { nameOf } = usePlaceNames(3)
  const { op } = step
  const isParity = op.kind === 'parity'
  const placeOf = ({ kind, letter }: SolvingStep['op']) => (kind === 'parity' ? '' : nameOf(stickerOfLetter(3, kind, letter)))

  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])

  const title = ({ kind, repeat }: Mistake) =>
    kind === 'otherLetter' ? t('solves.mistakes.otherLetter', { other: placeOf(repeat!), place: placeOf(op) }) : t(`solves.mistakes.${kind}`)

  return (
    <section aria-labelledby="solve-help" className="flex flex-1 flex-col gap-3">
      <div>
        <h2 id="solve-help" ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">
          {t('solves.which')}
        </h2>
        <p className="text-sm text-muted">
          {isParity ? t('solves.parityMoves') : t('solves.theMoves', { place: placeOf(op) })} <OpMoves op={op} />
        </p>
      </div>
      <ul className="grid gap-2.5 md:grid-cols-2">
        {likelyMistakes(step).map((mistake) => (
          <li key={title(mistake)} className="grid grid-cols-[5fr_7fr] items-center gap-3.5 rounded-card border border-border bg-surface p-3">
            <CubePair state={mistake.state} look={PLAIN} />
            <div className="flex min-w-0 flex-col gap-1 text-[15px] leading-[21px]">
              <h3 className="font-semibold">{title(mistake)}</h3>
              <p>{t(mistake.repeat ? 'solves.repeat' : 'solves.fix')}</p>
              <p className="text-lg leading-6 *:justify-start">
                {mistake.repeat ? <OpMoves op={mistake.repeat} /> : <Alg className="font-bold">{formatAlg(mistake.fix, 3)}</Alg>}
              </p>
              {mistake.repeat && <p>{isParity ? t('solves.thenParity') : t('solves.thenLetter', { place: placeOf(op) })}</p>}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2.5 rounded-card bg-surface-2 px-4 py-3 text-sm leading-[21px]">
        <h3 className="font-semibold">{t('solves.none')}</h3>
        <p>{isParity ? t('solves.noneParity') : t('solves.noneLetter', { name: swapName(op) })}</p>
        <button type="button" onClick={onStartAgain} className={secondaryButton}>
          {t('solves.fromScramble')}
        </button>
      </div>
    </section>
  )
}
