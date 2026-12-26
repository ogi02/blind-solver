// The pages behind the rows in Settings. Changes are saved as they are made.
import { useTranslation } from 'react-i18next'
import { Chips, MultiChips } from '../components/controls.tsx'
import { LettersLink } from '../learn/LettersLink.tsx'
import { methodOptions } from '../settings/labels.ts'
import { ALL_PIECE_TYPES, COLOURS, frontColours, setActive, toggleLearning } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { LetterGrid } from './LetterGrid.tsx'

const Intro = ({ children }: { children: string }) => <p className="text-muted">{children}</p>
const Heading = ({ children }: { children: string }) => (
  <h2 className="mb-1.5 text-[13px] font-semibold text-muted">{children}</h2>
)

export function LetterSchemePage() {
  const { t } = useTranslation()
  return (
    <Page title={t('settings.letterScheme')} back="/settings">
      <Intro>{t('letters.intro')}</Intro>
      <LettersLink>{t('letters.see')}</LettersLink>
      <LetterGrid wide aboveNav />
    </Page>
  )
}

export function ActiveMethodChips({ choose = setActive }: { choose?: typeof setActive }) {
  const { t } = useTranslation()
  const [{ active }, set] = useUserSettings()
  return ALL_PIECE_TYPES.map((type) => (
    <div key={type}>
      <Heading>{t(`pieces.${type}`)}</Heading>
      <Chips
        label={t(`pieces.${type}`)}
        options={methodOptions(type)}
        value={active[type]}
        onChange={(id) => set((s) => choose(s, type, id))}
      />
    </div>
  ))
}

export function ActiveMethodsPage() {
  const { t } = useTranslation()
  return (
    <Page title={t('settings.active')} back="/settings">
      <Intro>{t('active.intro')}</Intro>
      <ActiveMethodChips />
    </Page>
  )
}

export function LearningPage() {
  const { t } = useTranslation()
  const [{ active, learning }, set] = useUserSettings()
  return (
    <Page title={t('settings.learning')} back="/settings">
      <Intro>{t('learning.intro')}</Intro>
      {ALL_PIECE_TYPES.map((type) => (
        <div key={type}>
          <Heading>{t(`pieces.${type}`)}</Heading>
          <MultiChips
            label={t(`pieces.${type}`)}
            options={methodOptions(type)}
            selected={learning[type]}
            locked={active[type]}
            onToggle={(id) => set((s) => toggleLearning(s, type, id))}
          />
        </div>
      ))}
    </Page>
  )
}

export function OrientationPage() {
  const { t } = useTranslation()
  const [{ orientation }, set] = useUserSettings()
  const options = (colours: typeof COLOURS | ReturnType<typeof frontColours>) =>
    colours.map((value) => ({ value, label: t(`colours.${value}`) }))
  return (
    <Page title={t('settings.orientation')} back="/settings">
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
