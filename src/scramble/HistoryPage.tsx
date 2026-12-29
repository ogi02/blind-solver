import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { secondaryButton } from '../components/controls.tsx'
import { dangerButton, Dialog } from '../components/Dialog.tsx'
import { HoldCube } from '../settings/HoldCube.tsx'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { usePlaceState } from '../shell/usePlace.ts'
import { asText, previousSets, scrambleDb, useScrambleSets, type ScrambleSet } from './history.ts'
import { ScrambleList } from './ScrambleList.tsx'
import { useCopy } from './useCopy.tsx'
import { useEventName } from './useEventName.ts'

export function HistoryPage() {
  const { t } = useTranslation()
  const { from } = useOrigin()
  const sets = useScrambleSets()
  const [isClearing, setIsClearing] = useState(false)
  const { copy, toast } = useCopy()

  const previous = previousSets(sets ?? [])
  const clear = () => {
    setIsClearing(false)
    // Blocked storage has its own message on every page.
    scrambleDb.sets.bulkDelete(previous.map(({ id }) => id)).catch(() => {})
  }

  return (
    <Page title={t('scramble.history')} back={from ?? '/scramble'}>
      <p className="text-[13px] text-muted">{t('scramble.historyNote')}</p>
      {sets && !previous.length && <p>{t('scramble.historyEmpty')}</p>}
      {previous.length > 0 && (
        <>
          <HoldCube className="-mt-3" />
          <ul className="flex flex-col gap-2">
            {previous.map((set) => (
              <Entry key={set.id} set={set} copy={copy} />
            ))}
          </ul>
          <button type="button" onClick={() => setIsClearing(true)} className={secondaryButton}>
            {t('scramble.clear')}
          </button>
        </>
      )}
      {isClearing && (
        <Dialog title={t('scramble.clearTitle')} onClose={() => setIsClearing(false)}>
          <p>{t('scramble.clearText')}</p>
          <button type="button" onClick={clear} className={dangerButton}>
            {t('scramble.clear')}
          </button>
          <button type="button" onClick={() => setIsClearing(false)} className={secondaryButton}>
            {t('common.cancel')}
          </button>
        </Dialog>
      )}
      {toast}
    </Page>
  )
}

function Entry({ set, copy }: { set: ScrambleSet; copy: ReturnType<typeof useCopy>['copy'] }) {
  const { t, i18n } = useTranslation()
  const nameOf = useEventName()
  const text = useRef<HTMLDivElement>(null)
  const [isOpen, setOpen] = usePlaceState(`set ${set.id}`, false)
  const time = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(set.id)
  const heading = `${nameOf(set.event)} · ${time}`
  return (
    <li className="flex flex-col rounded-card border border-border bg-surface pt-1.5 pr-1.5 pb-3.5 pl-3.5">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-[13px] font-semibold text-muted">{heading}</h2>
        <button
          type="button"
          aria-label={`${t('scramble.copy')}: ${heading}`}
          onClick={() => void copy(asText(set), text)}
          className="min-h-11 rounded-chip px-3 text-sm font-semibold text-accent-text"
        >
          {t('scramble.copy')}
        </button>
      </div>
      <div ref={text} className="pr-2">
        {set.event === 'mbld' ? (
          <details open={isOpen} onToggle={(event) => setOpen(event.currentTarget.open)}>
            <summary className="min-h-11 cursor-pointer py-2.5 font-medium">
              {t('scramble.cubeCount', { count: set.scrambles.length })}
            </summary>
            <ScrambleList scrambles={set.scrambles} />
          </details>
        ) : (
          <p className="font-mono text-sm leading-[21px] font-medium">{set.scrambles[0]}</p>
        )}
      </div>
    </li>
  )
}
