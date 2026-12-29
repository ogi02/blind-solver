// The screen of everything that is solved step by step next to a cube: the example solves, and the first solving in a lesson.
import { useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { useKeys } from '../components/keys.ts'
import { useTapGuard } from '../components/useTapGuard.ts'
import { useScreenOn } from '../components/useWakeLock.ts'
import { textLink } from '../learn/LettersLink.tsx'
import { focusTitle } from '../shell/focusTitle.ts'
import { BackLink, Page } from '../shell/Page.tsx'
import { Help } from './Help.tsx'
import type { SolveStep } from './steps.ts'

export type StepContent = { picture: ReactNode; text: ReactNode } | { words: ReactNode; text: ReactNode }
type Way = { to: string; state?: unknown }

type SolveScreenProps = {
  title: string
  back: Way
  steps: readonly SolveStep[]
  index: number
  onStep: (index: number) => void
  /** Of the step at `index`. */
  content: StepContent
  /** With "Start again" in the header, after the first step. */
  hasStartAgain?: boolean
  /** Above the picture, with a function that opens a step. */
  parts?: (show: (index: number) => void) => ReactNode
  /** Above the buttons of the last step. */
  endLink?: ReactNode
  /** Takes the place of "Next" at the last step. */
  wayOn: Way & { label: string; isBack?: boolean; onUse?: () => void }
}

/** The button that was used is gone, so its place takes the focus. */
const focusOnMount = (element: HTMLElement | null) => element?.focus({ preventScroll: true })

export function SolveScreen({ title, back, steps, index, onStep, content, hasStartAgain, parts, endLink, wayOn }: SolveScreenProps) {
  const { t } = useTranslation()
  useScreenOn()
  const [isHelpOpen, setHelpOpen] = useState(false)
  const helpButton = useRef<HTMLButtonElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const step = steps[index]
  const isLast = index === steps.length - 1
  const guard = useTapGuard(isLast)
  const goTo = (next: number) => {
    setHelpOpen(false)
    onStep(next)
  }
  // Not while the help is open: it is about this step.
  useKeys(
    isHelpOpen
      ? {}
      : {
          next: isLast ? undefined : () => goTo(index + 1),
          back:
            index > 0
              ? () => {
                  goTo(index - 1)
                  // The link that had the focus gives way to the button.
                  if (isLast) requestAnimationFrame(() => nextButton.current?.focus({ preventScroll: true }))
                }
              : undefined,
        },
  )
  const startAgain = () => {
    goTo(0)
    // The button goes away.
    focusTitle()
  }

  const move = (text: string, next: number, look: string) => {
    const isEnd = next < 0
    return (
      <button
        ref={next > index ? nextButton : undefined}
        type="button"
        aria-disabled={isEnd}
        onClick={() => !isEnd && goTo(next)}
        className={isEnd ? `${secondaryButton} cursor-default text-muted` : look}
      >
        {text}
      </button>
    )
  }
  // A second tap on "Next" is not meant for the link that takes its place.
  const leave = (event: MouseEvent) => {
    let isMeant = false
    guard(() => (isMeant = true))(event)
    if (isMeant) wayOn.onUse?.()
    else event.preventDefault()
  }

  const WayOn = wayOn.isBack ? BackLink : Link

  return (
    // As high as the screen, so that the buttons stay in one place and the picture takes what is left.
    <div className="flex min-h-dvh md:min-h-[min(100dvh,820px)] flex-col [&>main]:flex-1 [&>main]:gap-2 [&>main]:pt-0 [&>main]:pb-0">
      <Page
        title={title}
        back={back.to}
        backState={back.state}
        actions={
          hasStartAgain && index > 0 && (
            <button type="button" onClick={startAgain} className="min-h-11 shrink-0 rounded-chip px-2 text-sm font-semibold text-accent-text">
              {t('solves.startAgain')}
            </button>
          )
        }
      >
        {parts?.(goTo)}
        {isHelpOpen && step.kind === 'solving' ? (
          <Help step={step} onStartAgain={startAgain} />
        ) : (
          <>
            {'picture' in content ? (
              <div className="relative min-h-45 flex-1">
                <div className="absolute inset-0 [&_svg]:h-full">{content.picture}</div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-center gap-2">{content.words}</div>
            )}
            <div aria-live="polite" className="mx-auto flex max-w-prose flex-col gap-1 text-center text-[15px] leading-[21px]">
              {content.text}
            </div>
            <div className="flex min-h-11 flex-wrap justify-center gap-x-6">
              {step.kind === 'solving' && (
                <button ref={helpButton} type="button" onClick={() => setHelpOpen(true)} className={`${textLink} text-sm`}>
                  {t('solves.different')}
                </button>
              )}
              {isLast && endLink}
            </div>
          </>
        )}
        <div className="sticky bottom-0 -mx-5 flex gap-2.5 bg-bg px-5 pt-1 pb-[calc(12px+env(safe-area-inset-bottom))] *:flex-1">
          {isHelpOpen ? (
            <button
              type="button"
              onClick={() => {
                setHelpOpen(false)
                requestAnimationFrame(() => helpButton.current?.focus())
              }}
              className={primaryButton}
            >
              {t('solves.rightAgain')}
            </button>
          ) : (
            <>
              {move(t('algPicture.back'), index - 1, secondaryButton)}
              {isLast ? (
                <WayOn ref={focusOnMount} to={wayOn.to} state={wayOn.state} onClick={leave} className={`${primaryButton} text-center`}>
                  {wayOn.label}
                </WayOn>
              ) : (
                move(t('algPicture.next'), index + 1, primaryButton)
              )}
            </>
          )}
        </div>
      </Page>
    </div>
  )
}
