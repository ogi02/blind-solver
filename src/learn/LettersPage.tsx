import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router'
import { SegmentedControl } from '../components/controls.tsx'
import { SPEFFZ } from '../cube'
import { LetterPicture } from '../picture/LetterPicture.tsx'
import { changedPositions } from '../settings/letters.ts'
import { OrientationLink } from '../settings/HoldCube.tsx'
import { useUserSettings } from '../settings/store.ts'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { PlaceScope } from '../shell/PlaceScope.tsx'
import { Blocks } from './Blocks.tsx'
import { getLesson, type Chapter } from './lesson.ts'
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
  const [rule, ...others] = getLesson('letters', i18n.language)!.chapters
  const ruleText = (
    <TextSection chapter={rule}>
      <OrientationLink className="-mt-2.5 self-start" />
    </TextSection>
  )
  return (
    <Page title={t('learn.letters')} back={isStep ? '/learn' : (from ?? '/learn')}>
      {isStep && <StepBar step="letters" />}
      {isStep && ruleText}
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
      {/* UF, the example in the text, and UFR. */}
      <PlaceScope key={type} name={type}>
        <LetterPicture size={3} type={type} start="C" />
      </PlaceScope>
      {/* Opened to look up a letter: the picture comes first. */}
      {!isStep && ruleText}
      <YourLetters isStep={isStep} />
      {others.map((chapter) => (
        <TextSection key={chapter.id} chapter={chapter}>
          {chapter.id === 'apart' && !isStep && (
            <div>
              <p>{t('learn.otherLetters')}</p>
              <ul className="flex flex-wrap gap-x-5">
                {OTHER_LESSONS.map(([piece, lesson]) => (
                  <li key={piece}>
                    <Link to={`${lesson}?chapter=letters`} className={textLink}>
                      {t(`pieces.${piece}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </TextSection>
      ))}
      {isStep && <NextStep step="letters" />}
    </Page>
  )
}

function TextSection({ chapter: { title, blocks }, children }: { chapter: Chapter; children?: ReactNode }) {
  return (
    <section className="flex max-w-prose flex-col gap-2.5 leading-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <Blocks blocks={blocks} type="edge" />
      {children}
    </section>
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
      {changed.length > 0 && (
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
