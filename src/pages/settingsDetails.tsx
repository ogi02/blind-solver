// The pages behind the rows in Settings. Changes are saved as they are made.
import { useTranslation } from 'react-i18next'
import type { PieceType } from '../cube'
import { Chips, MultiChips } from '../components/controls.tsx'
import { capitalized, colourWord } from '../i18n/colourWords.ts'
import { LettersLink } from '../learn/LettersLink.tsx'
import { PATH } from '../learn/path.ts'
import { activeOptions, methodOptions, pieceHeading } from '../settings/labels.ts'
import { PieceGroups } from '../settings/PieceGroups.tsx'
import { COLOURS, frontColours, NONE, setActive, toggleLearning, type ActiveMethod, type UserSettings } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { LetterGrid } from './LetterGrid.tsx'

const Intro = ({ children }: { children: string }) => <p className="text-muted">{children}</p>
const Heading = ({ children }: { children: string }) => (
  <h2 className="mb-1.5 text-[13px] font-semibold text-muted">{children}</h2>
)

export function LetterSchemePage() {
  const { t } = useTranslation()
  const { from } = useOrigin()
  return (
    // Opened from the learning path, it leads back there.
    <Page title={t('settings.letterScheme')} back={from?.startsWith(PATH) ? from : '/settings'}>
      <Intro>{t('letters.intro')}</Intro>
      <LettersLink>{t('letters.see')}</LettersLink>
      <LetterGrid wide aboveNav />
    </Page>
  )
}

type ActiveMethodChipsProps = {
  active: UserSettings['active']
  /** Below the heading of the big cubes. */
  bigCubesNote?: string
  onChoose: (type: PieceType, id: ActiveMethod) => void
}

export function ActiveMethodChips({ active, bigCubesNote, onChoose }: ActiveMethodChipsProps) {
  const { t } = useTranslation()
  return (
    <PieceGroups bigCubesNote={bigCubesNote}>
      {(type) => (
        <Chips
          label={pieceHeading(t, type)}
          options={activeOptions(t, type)}
          value={active[type]}
          onChange={(id) => onChoose(type, id)}
        />
      )}
    </PieceGroups>
  )
}

export function ActiveMethodsPage() {
  const { t } = useTranslation()
  const [{ active }, set] = useUserSettings()
  return (
    <Page title={t('settings.active')} back="/settings">
      <Intro>{t('active.intro')}</Intro>
      <ActiveMethodChips active={active} onChoose={(type, id) => set((s) => setActive(s, type, id))} />
    </Page>
  )
}

export function LearningPage() {
  const { t } = useTranslation()
  const [{ active, learning }, set] = useUserSettings()
  return (
    <Page title={t('settings.learning')} back="/settings">
      <Intro>{t('learning.intro')}</Intro>
      <PieceGroups>
        {(type) => (
          <MultiChips
            label={pieceHeading(t, type)}
            options={methodOptions(type)}
            selected={learning[type]}
            locked={active[type] === NONE ? null : active[type]}
            onToggle={(id) => set((s) => toggleLearning(s, type, id))}
          />
        )}
      </PieceGroups>
    </Page>
  )
}

export function OrientationPage() {
  const { t, i18n } = useTranslation()
  const { from } = useOrigin()
  const [{ orientation }, set] = useUserSettings()
  const options = (colours: typeof COLOURS | ReturnType<typeof frontColours>) =>
    colours.map((value) => ({ value, label: capitalized(colourWord(i18n.language, value)) }))
  return (
    <Page title={t('settings.orientation')} back={from ?? '/settings'} backInHistory={from !== null}>
      <Intro>{t('orientation.intro')}</Intro>
      <div>
        <Heading>{t('orientation.top')}</Heading>
        <Chips
          label={t('orientation.top')}
          options={options(COLOURS)}
          value={orientation.top}
          onChange={(top) =>
            set((s) => {
              // Keep the front colour if it can still be in front.
              const fronts = frontColours(top)
              const front = fronts.includes(s.orientation.front) ? s.orientation.front : fronts[0]
              return { ...s, orientation: { top, front } }
            })
          }
        />
      </div>
      <div>
        <Heading>{t('orientation.front')}</Heading>
        <Chips
          label={t('orientation.front')}
          options={options(frontColours(orientation.top))}
          value={orientation.front}
          onChange={(front) => set((s) => ({ ...s, orientation: { ...s.orientation, front } }))}
        />
      </div>
    </Page>
  )
}
