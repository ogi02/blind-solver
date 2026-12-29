import { useTranslation } from 'react-i18next'
import { LinkRow, Row, Section, SegmentedControl, SwitchRow } from '../components/controls.tsx'
import { capitalized, colourWord } from '../i18n/colourWords.ts'
import { activeName } from '../settings/labels.ts'
import { lettersSummary } from '../settings/letters.ts'
import { ALL_PIECE_TYPES, THEMES, type Colour } from '../settings/schema.ts'
import { useDeviceSettings, useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { AccountSection, DataSection } from './accountSettings.tsx'

export function SettingsPage() {
  const { t, i18n } = useTranslation()
  const [device, setDevice] = useDeviceSettings()
  const [user, setUser] = useUserSettings()
  const { top, front } = user.orientation
  const name = (colour: Colour) => capitalized(colourWord(i18n.language, colour))

  return (
    <Page title={t('settings.title')} back="/">
      <AccountSection />
      <Section title={t('settings.app')} note={t('settings.deviceNote')}>
        <Row label={t('settings.language')}>
          <SegmentedControl
            label={t('settings.language')}
            options={[
              { value: 'en', label: 'English' },
              { value: 'bg', label: 'Български' },
            ]}
            value={device.language ?? 'en'}
            onChange={(language) => setDevice((s) => ({ ...s, language }))}
          />
        </Row>
        <Row label={t('settings.theme')}>
          <SegmentedControl
            label={t('settings.theme')}
            options={THEMES.map((value) => ({ value, label: t(`settings.themes.${value}`) }))}
            value={device.theme}
            onChange={(theme) => setDevice((s) => ({ ...s, theme }))}
          />
        </Row>
      </Section>

      <Section title={t('settings.cube')}>
        <LinkRow
          to="/settings/orientation"
          label={t('settings.orientation')}
          hint={t('settings.orientationValue', { top: name(top), front: name(front) })}
        />
      </Section>

      <Section title={t('settings.letters')}>
        <LinkRow to="/settings/letters" label={t('settings.letterScheme')} hint={lettersSummary(t, user.letters)} />
      </Section>

      <Section title={t('cards.title')}>
        <LinkRow
          to="/settings/cards"
          label={t('cards.row')}
          value={t('cards.perDayValue', { count: user.cards.newPerDay })}
        />
      </Section>

      <Section title={t('settings.methods')}>
        <LinkRow
          to="/settings/methods"
          label={t('settings.active')}
          hint={ALL_PIECE_TYPES.map((type) => `${t(`pieces.${type}`)}: ${activeName(t, type, user.active[type])}`).join(' · ')}
        />
        <LinkRow
          to="/settings/learning"
          label={t('settings.learning')}
          value={t('settings.learningCount', { count: Object.values(user.learning).flat().length })}
        />
      </Section>

      <Section title={t('settings.algs')}>
        <Row label={t('settings.sliceStyle')}>
          <SegmentedControl
            label={t('settings.sliceStyle')}
            options={[
              { value: 'r', label: 'r' },
              { value: '2R', label: '2R' },
            ]}
            value={user.sliceStyle}
            onChange={(sliceStyle) => setUser((s) => ({ ...s, sliceStyle }))}
          />
        </Row>
        <SwitchRow
          label={t('settings.adjusted')}
          hint={t('settings.adjustedHint')}
          checked={user.showAdjustedLetters}
          onChange={(showAdjustedLetters) => setUser((s) => ({ ...s, showAdjustedLetters }))}
        />
        <SwitchRow
          label={t('settings.positions')}
          hint={t('settings.positionsHint')}
          checked={user.showPositions}
          onChange={(showPositions) => setUser((s) => ({ ...s, showPositions }))}
        />
      </Section>

      <Section title={t('scramble.settings')}>
        <SwitchRow
          label={t('scramble.keepAwake')}
          hint={t('scramble.keepAwakeHint')}
          checked={device.scramble.keepAwake}
          onChange={(keepAwake) => setDevice((s) => ({ ...s, scramble: { ...s.scramble, keepAwake } }))}
        />
      </Section>

      <DataSection />

      <Section title={t('about.title')}>
        <LinkRow to="/about" label={t('about.row')} />
      </Section>
    </Page>
  )
}
