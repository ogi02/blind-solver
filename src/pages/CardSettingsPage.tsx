import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Chips, Row, Section, SegmentedControl, SwitchRow } from '../components/controls.tsx'
import { MAX_NEW_PER_DAY, NEW_CARD_ORDERS, RETENTIONS, type CardSettings } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'

export function CardSettingsPage() {
  const { t } = useTranslation()
  const [{ cards }, set] = useUserSettings()
  const change = (changes: Partial<CardSettings>) => set((s) => ({ ...s, cards: { ...s.cards, ...changes } }))
  // Only while typing, so that the field can be empty for a moment.
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <Page title={t('cards.title')} back="/settings">
      <Section title={t('cards.new')} note={t('cards.newHint')}>
        <div className="flex min-h-13 items-center gap-3 px-3.5 py-2">
          <label htmlFor="new-per-day" className="flex-1">
            {t('cards.perDay')}
          </label>
          <input
            id="new-per-day"
            inputMode="numeric"
            autoComplete="off"
            value={typed ?? cards.newPerDay}
            onChange={({ target: { value } }) => {
              if (!/^\d{0,3}$/.test(value)) return
              setTyped(value)
              if (value) change({ newPerDay: Math.min(Number(value), MAX_NEW_PER_DAY) })
            }}
            onBlur={() => setTyped(null)}
            className="h-11 w-20 rounded-chip border border-border bg-surface px-3 text-center text-base"
          />
        </div>
        <div className="flex flex-col gap-2 px-3.5 py-3">
          <span>{t('cards.order')}</span>
          <Chips
            label={t('cards.order')}
            options={NEW_CARD_ORDERS.map((value) => ({ value, label: t(`cards.orders.${value}`) }))}
            value={cards.newOrder}
            onChange={(newOrder) => change({ newOrder })}
          />
        </div>
      </Section>
      <Section
        title={t('cards.reviews')}
        note={
          <>
            <p>{t('cards.retentionHint')}</p>
            <p>{t('cards.swipeHint')}</p>
          </>
        }
      >
        <SwitchRow
          label={t('cards.wordToPair')}
          hint={t('cards.wordToPairHint')}
          checked={cards.wordToPair}
          onChange={(wordToPair) => change({ wordToPair })}
        />
        <Row label={t('cards.retention')}>
          <SegmentedControl
            label={t('cards.retention')}
            options={RETENTIONS.map((value) => ({ value: String(value), label: `${Math.round(100 * value)}%` }))}
            value={String(cards.retention)}
            onChange={(value) => change({ retention: Number(value) })}
          />
        </Row>
      </Section>
    </Page>
  )
}
