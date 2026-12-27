import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router'
import { SegmentedControl } from '../components/controls.tsx'
import { SPEFFZ } from '../cube'
import { LetterPicture } from '../picture/LetterPicture.tsx'
import { changedPositions } from '../settings/letters.ts'
import { useUserSettings } from '../settings/store.ts'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { Blocks } from './Blocks.tsx'
import { getLesson } from './lesson.ts'
import { textLink } from './LettersLink.tsx'
import { pathOf } from './path.ts'
import { NextStep, StepBar } from './PathParts.tsx'

const OTHER_LESSONS = [
  ['wing', '/learn/wing/r2'],
  ['xcenter', '/learn/xcenter/u2'],
  ['tcenter', '/learn/tcenter/u2'],
] as const

/** Which sticker has which letter, for edges and corners. `isStep`: as a step of the learning path. */
export function LettersPage({ isStep = false }: { isStep?: boolean }) {
  const { t, i18n } = useTranslation()
  const { state } = useLocation()
  const { from } = useOrigin()
  const [params, setParams] = useSearchParams()
  const type = params.get('type') === 'corner' ? 'corner' : 'edge'
  return (
    <Page title={t('learn.letters')} back={isStep ? '/learn' : (from ?? '/learn')} backInHistory={!isStep && from !== null}>
      {isStep && <StepBar step="letters" />}
      <div className="self-center">
        <SegmentedControl
          label={t('learn.lettersOf')}
          options={[
            { value: 'edge', label: t('learn.edges') },
            { value: 'corner', label: t('learn.corners') },
          ]}
          value={type}
          onChange={(value) => setParams({ type: value }, { replace: true, state, preventScrollReset: true, flushSync: true })}
        />
      </div>
      {/* UF and UFR, the examples in the text. */}
      <LetterPicture key={type} size={3} type={type} start="C" />
      {getLesson('letters', i18n.language)!.chapters.map(({ id, title, blocks }) => (
        <section key={id} className="flex max-w-prose flex-col gap-2.5 leading-6">
          <h2 className="text-lg font-semibold">{title}</h2>
          <Blocks blocks={blocks} type="edge" />
          {id === 'rule' && <YourLetters isStep={isStep} />}
          {id === 'apart' && (
            <div>
              <p>{t('learn.otherLetters')}</p>
              <ul className="flex flex-wrap gap-x-5">
                {OTHER_LESSONS.map(([piece, lesson]) => (
                  <li key={piece}>
                    <Link to={`${lesson}?chapter=letters`} state={isStep ? { from: pathOf('letters') } : null} className={textLink}>
                      {t(`pieces.${piece}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ))}
      {isStep && <NextStep step="letters" />}
    </Page>
  )
}

/** How the user's letters differ from the ones in the rule. */
function YourLetters({ isStep }: { isStep: boolean }) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const { isInSetup } = useOrigin()
  const changed = changedPositions(letters)
  return (
    <div>
      {changed.length === 0 ? (
        <p>{t('learn.lettersSame')}</p>
      ) : (
        <>
          <p>{t('learn.lettersChanged')}</p>
          <ul className="flex flex-wrap gap-x-5 font-mono font-bold text-accent-text">
            {changed.map((index) => (
              <li key={index}>{t('letters.changedRow', { position: SPEFFZ[index], letter: letters[index] })}</li>
            ))}
          </ul>
        </>
      )}
      <Link to={isInSetup ? '/setup' : '/settings/letters'} state={isInSetup ? { changeLetters: true } : isStep ? { from: pathOf('letters') } : null} className={textLink}>
        {t('letters.change')}
      </Link>
    </div>
  )
}
