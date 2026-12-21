// The pages behind the rows in Settings. Changes are saved as they are made.
import { useTranslation } from 'react-i18next'
import { FACES, METHODS, SPEFFZ, type PieceType } from '../cube'
import { Chips, MultiChips, Row, Section } from '../components/controls.tsx'
import { Icon } from '../components/Icon.tsx'
import { bufferName, LETTER_PRESETS, methodName, methodOptions, schemeOf } from '../settings/labels.ts'
import { ALL_PIECE_TYPES, COLOURS, frontColours, setActive, setLetter, toggleLearning } from '../settings/schema.ts'
import { useUserSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'

const Intro = ({ children }: { children: string }) => <p className="text-muted">{children}</p>
const Heading = ({ children }: { children: string }) => (
  <h2 className="mb-1.5 text-[13px] font-semibold text-muted">{children}</h2>
)

export function LettersPage() {
  const { t } = useTranslation()
  const [{ letters }, set] = useUserSettings()
  const change = (next: string) => set((s) => ({ ...s, letters: next }))
  return (
    <Page title={t('settings.letterScheme')} back="/settings">
      <Intro>{t('letters.intro')}</Intro>
      <Chips
        label={t('letters.presets')}
        options={[
          { value: 'speffz', label: t('schemes.speffz') },
          { value: 'zForX', label: t('schemes.zForX') },
        ]}
        // Nothing is selected while the letters are custom.
        value={schemeOf(letters) as keyof typeof LETTER_PRESETS}
        onChange={(preset) => change(LETTER_PRESETS[preset])}
      />
      <p className="text-[13px] text-muted">{t('letters.facesHint')}</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {FACES.map((face, f) => (
          <fieldset key={face} className="rounded-card border border-border bg-surface px-3.5 pt-1 pb-3.5">
            <legend className="px-1 text-[13px] font-semibold text-muted">{t(`letters.faces.${face}`)}</legend>
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((spot) => {
                const index = f * 4 + spot
                return (
                  <input
                    key={spot}
                    aria-label={t('letters.position', { letter: SPEFFZ[index] })}
                    value={letters[index]}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => {
                      // The newest character may come before or after the old one.
                      const typed = event.target.value.toUpperCase().replace(letters[index], '')
                      if (/^[A-Z]$/.test(typed)) change(setLetter(letters, index, typed))
                    }}
                    className="h-12 min-w-0 rounded-chip border border-border bg-bg text-center font-mono text-lg font-bold"
                  />
                )
              })}
            </div>
          </fieldset>
        ))}
      </div>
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

export function BuffersPage() {
  const { t } = useTranslation()
  const [{ buffers, letters }, set] = useUserSettings()
  const withChoice = ALL_PIECE_TYPES.filter((type) => METHODS[type].some((method) => method.anyBuffer))
  return (
    <Page title={t('settings.buffers')} back="/settings">
      <Intro>{t('buffers.intro')}</Intro>
      <Section title={t('buffers.choose')}>
        {withChoice.map((type) => (
          <Row key={type} label={`${t(`pieces.${type}`)} · ${methodName(type, '3style')}`}>
            <select
              aria-label={t('buffers.select', { piece: t(`pieces.${type}`) })}
              value={buffers[type]}
              onChange={(event) => {
                const buffer = event.target.value
                set((s) => ({ ...s, buffers: { ...s.buffers, [type]: buffer } }))
              }}
              className="h-11 rounded-chip border border-border bg-bg px-2.5 font-mono text-base font-medium"
            >
              {[...SPEFFZ].map((letter) => (
                <option key={letter} value={letter}>
                  {bufferName(type, letter, letters)}
                </option>
              ))}
            </select>
          </Row>
        ))}
      </Section>
      <Section title={t('buffers.fixed')}>
        {ALL_PIECE_TYPES.flatMap((type) =>
          METHODS[type]
            .filter((method) => !method.anyBuffer)
            .map((method) => (
              <Row key={type + method.id} label={`${t(`pieces.${type}`)} · ${methodName(type, method.id)}`}>
                <span className="font-mono text-sm text-muted">{bufferName(type, method.buffer, letters)}</span>
              </Row>
            )),
        )}
      </Section>
    </Page>
  )
}

export function OrderPage() {
  const { t } = useTranslation()
  const [{ bigCubeOrder }, set] = useUserSettings()
  const move = (from: number, by: 1 | -1) =>
    set((s) => {
      const order = [...s.bigCubeOrder]
      ;[order[from], order[from + by]] = [order[from + by], order[from]]
      return { ...s, bigCubeOrder: order }
    })
  const button = (type: PieceType, index: number, by: 1 | -1) => {
    const direction = by < 0 ? 'up' : 'down'
    return (
      <button
        type="button"
        aria-label={t(`order.${direction}`, { piece: t(`bigCubePieces.${type}`) })}
        // Not `disabled`, which would drop the keyboard focus at the end of the list.
        aria-disabled={bigCubeOrder[index + by] === undefined}
        onClick={() => bigCubeOrder[index + by] !== undefined && move(index, by)}
        className="flex size-11 items-center justify-center rounded-chip bg-surface-2 aria-disabled:cursor-default aria-disabled:opacity-40"
      >
        <Icon name={direction} size={18} />
      </button>
    )
  }
  return (
    <Page title={t('settings.order')} back="/settings">
      <Intro>{t('order.intro')}</Intro>
      <ol className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
        {bigCubeOrder.map((type, index) => (
          <li key={type} className="flex min-h-15 items-center gap-2 px-3.5 py-2">
            <span className="w-6 font-mono text-muted">{index + 1}</span>
            <span className="flex-1">{t(`bigCubePieces.${type}`)}</span>
            {button(type, index, -1)}
            {button(type, index, 1)}
          </li>
        ))}
      </ol>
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
