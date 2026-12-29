import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { textLink } from '../learn/LettersLink.tsx'
import { HoldCube } from '../settings/HoldCube.tsx'
import { isCubeCount } from '../settings/schema.ts'
import { useDeviceSettings } from '../settings/store.ts'
import { Page } from '../shell/Page.tsx'
import { MAX_CUBES } from './events.ts'
import { asText } from './history.ts'
import { BottomBar, MakingFailed, ScrambleActions } from './parts.tsx'
import { ScrambleList } from './ScrambleList.tsx'
import { useCopy } from './useCopy.tsx'
import { useScrambles } from './useScrambles.ts'

export function MbldPage() {
  const { t } = useTranslation()
  const [device, setDevice] = useDeviceSettings()
  const { cubes } = device.scramble
  const { current, progress, hasFailed, cancel, makeNew, changeCount, retry } = useScrambles('mbld', cubes)
  const { copy, toast } = useCopy()
  // The practice in the learning path that the scrambler was opened from.
  const { from, isPractice } = (useLocation().state ?? {}) as { from?: string; isPractice?: boolean }
  const list = useRef<HTMLOListElement>(null)
  /** Counts the numbers of cubes that were not allowed, since the last one that was. */
  const [refused, setRefused] = useState(0)

  // Once, when the page is opened: another tab may be at another event.
  useEffect(() => {
    setDevice((s) => (s.scramble.mbld ? s : { ...s, scramble: { ...s.scramble, mbld: true } }))
  }, [setDevice])

  const setCubes = (count: number) => setDevice((s) => ({ ...s, scramble: { ...s.scramble, cubes: count } }))
  // What is on the screen counts: the set can be older than the setting.
  const count = progress?.total ?? (hasFailed ? cubes : (current?.scrambles.length ?? cubes))
  const change = (wanted: number) => {
    setRefused(0)
    if (wanted === count) return
    setCubes(wanted)
    changeCount(wanted)
  }
  const stop = () => {
    setRefused(0)
    cancel()
    if (current) setCubes(current.scrambles.length)
  }

  const startNew = () => {
    setRefused(0)
    setCubes(count)
    makeNew(count)
  }

  const scrambles = progress?.scrambles ?? current?.scrambles ?? []
  return (
    <Page
      title="MBLD"
      back="/scramble"
      backState={{ choose: true, from, isPractice }}
      actions={<ScrambleActions isShown={scrambles.length > 0} />}
    >
      <div className="-mb-8 flex flex-col gap-3">
        <CubeCount value={count} onChange={change} refused={refused} onRefuse={() => setRefused(refused + 1)} />
        <Link to="/learn/multiblind" state={{ from: '/scramble/mbld', backState: { from, isPractice } }} className={`${textLink} -my-2 self-start`}>
          {t('multiblind.link')}
        </Link>
        <HoldCube />
        {hasFailed && <MakingFailed onRetry={retry} />}
        {progress && progress.total > 1 && (
          <div className="flex items-center gap-3">
            <div
              role="progressbar"
              aria-label={t('scramble.making')}
              aria-valuenow={progress.scrambles.length}
              aria-valuemax={progress.total}
              className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
            >
              <div
                className="h-full bg-accent-strong"
                style={{ width: `${(100 * progress.scrambles.length) / progress.total}%` }}
              />
            </div>
            <span className="font-mono text-sm">
              {progress.scrambles.length}/{progress.total}
            </span>
            <button type="button" onClick={stop} className="min-h-11 rounded-chip px-3 font-semibold text-accent-text">
              {t('common.cancel')}
            </button>
          </div>
        )}
        {scrambles.length > 0 && <ScrambleList ref={list} scrambles={scrambles} isLarge />}
        {!scrambles.length && !progress && !hasFailed && <p className="text-muted">{t('scramble.noSet')}</p>}
        <BottomBar>
          <button type="button" onClick={startNew} className={`${secondaryButton} flex-1 px-2!`}>
            {t('scramble.newSet')}
          </button>
          <button
            type="button"
            disabled={!current || !!progress}
            onClick={() => current && void copy(asText(current), list)}
            className={`${primaryButton} flex-[1.5] disabled:bg-surface-2 disabled:text-muted`}
          >
            {t('scramble.copyAll')}
          </button>
        </BottomBar>
      </div>
      {toast}
    </Page>
  )
}

const step = 'size-12 text-[22px] -outline-offset-2 disabled:text-muted'

type CubeCountProps = {
  value: number
  onChange: (count: number) => void
  /** How many times in a row something else was typed. */
  refused: number
  onRefuse: () => void
}

function CubeCount({ value, onChange, refused, onRefuse }: CubeCountProps) {
  const { t } = useTranslation()
  // Only while typing: 100 cubes should not start with a set of 1, then of 10.
  const [typed, setTyped] = useState<string | null>(null)
  const finish = () => {
    if (typed === null) return
    setTyped(null)
    const wanted = typed.trim() || String(value)
    if (/^\d+$/.test(wanted) && isCubeCount(Number(wanted))) onChange(Number(wanted))
    else onRefuse()
  }
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1">
        <label htmlFor="cubes" className="block font-medium">
          {t('scramble.cubes')}
        </label>
        <p id="cubes-allowed" role="status" className="text-[13px] leading-[18px] text-danger">
          {/* A new element every time, so that screen readers say it again. */}
          {refused > 0 && <span key={refused}>{t('scramble.cubesAllowed', { max: MAX_CUBES })}</span>}
        </p>
      </div>
      <div className="flex rounded-button border border-border bg-surface">
        <button type="button" aria-label={t('scramble.fewer')} disabled={value <= 1} onClick={() => onChange(value - 1)} className={step}>
          −
        </button>
        <input
          id="cubes"
          inputMode="numeric"
          enterKeyHint="done"
          autoComplete="off"
          aria-describedby="cubes-allowed"
          value={typed ?? value}
          onFocus={(event) => event.target.select()}
          onChange={({ target }) => setTyped(target.value)}
          onBlur={finish}
          onKeyDown={(event) => event.key === 'Enter' && finish()}
          className="w-13 border-x border-border bg-transparent text-center font-mono text-lg font-bold -outline-offset-2"
        />
        <button
          type="button"
          aria-label={t('scramble.more')}
          disabled={value >= MAX_CUBES}
          onClick={() => onChange(value + 1)}
          className={step}
        >
          +
        </button>
      </div>
    </div>
  )
}
