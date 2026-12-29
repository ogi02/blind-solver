// "Use this one": takes over an alg from the tips of a lesson as the user's own.
import { createContext, use, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatAlg, toDisplay } from '../cube'
import { db } from '../data/db.ts'
import { createLive } from '../data/live.ts'
import { isUntouched } from '../data/undo.ts'
import { defaultAlg, overrideId, useOverrides, wholeAlg, type CaseAlg, type CaseSet } from '../methods/cases.ts'
import { useUserSettings } from '../settings/store.ts'
import { takeBack, takeOver, type Choice } from './takeOver.ts'

type Tips = { set: CaseSet; choices: readonly Choice[]; setChoices: (change: (old: readonly Choice[]) => readonly Choice[]) => void }
/** Around the tips of a lesson. In a chapter, an alg in a box is the one that the app uses. */
const TipsContext = createContext<Tips | null>(null)
export const TipAlgs = ({ value, children }: { value: Tips; children: ReactNode }) => <TipsContext value={value}>{children}</TipsContext>

/** Below an alg of a tip. Only for single letters of a 3x3: the tips for big cubes have examples of a way, not algs to choose. */
export function UseThisOne({ letter, text }: { letter: string; text: string }) {
  const tips = use(TipsContext)
  if (!tips || tips.set.byPair || tips.set.size > 3 || !Object.hasOwn(tips.set.cases, letter)) return null
  return <Action {...tips} letter={letter} text={text} />
}

/** As stored, to see whether an alg was saved again since, in another tab or on another device. */
const useAlgRecords = createLive(async () => new Map((await db.records.where('kind').equals('alg').toArray()).map((record) => [record.id, record])))

const buttonClass = 'min-h-11 text-sm font-semibold text-accent-text'

function Action({ set, choices, setChoices, letter, text }: Tips & { letter: string; text: string }) {
  const { t } = useTranslation()
  const overrides = useOverrides(set)
  const records = useAlgRecords()
  const [hasFailed, setFailed] = useState(false)
  const isBusy = useRef(false)
  const wasPressed = useRef(false)
  const button = useRef<HTMLButtonElement>(null)
  const caseName = useId()
  const [{ letters }] = useUserSettings()

  const id = overrideId(set, letter)
  const own = overrides?.get(id)
  const movesOf = (alg: CaseAlg) => formatAlg(wholeAlg(set, alg), set.size)
  const moves = movesOf({ text, isSetup: false })
  // However it is written: "R: M2" and "R M2 R'" are the same.
  const isUsed = own !== undefined && movesOf(own) === moves
  const last = choices.findLast((choice) => choice.id === id)
  // Not once it was saved again since: then there is nothing that "Undo" would take back.
  const undoable = isUsed && last?.text === text && isUntouched(records?.get(id), last.undo[0].after) ? last : undefined

  // The button that was pressed gives way to the other one, once the database has told everybody.
  const canUndo = undoable !== undefined
  useEffect(() => {
    if (!wasPressed.current || !button.current) return
    wasPressed.current = false
    button.current.focus({ preventScroll: true })
  }, [isUsed, canUndo])

  if (movesOf(defaultAlg(set, letter)) === moves) return null
  const change = async (work: () => Promise<void>) => {
    if (isBusy.current) return
    isBusy.current = true
    wasPressed.current = true
    setFailed(false)
    try {
      await work()
    } catch {
      wasPressed.current = false
      setFailed(true)
    }
    isBusy.current = false
  }
  return (
    // As high as with a button while the own algs are loading.
    <div className="-mb-2 flex min-h-11 flex-wrap items-center gap-x-5 pl-14">
      <span id={caseName} hidden>
        {t('learn.case', { letters: toDisplay(letter, letters) })}
      </span>
      <span role="status" className="text-sm text-muted empty:hidden">
        {isUsed && t('learn.used')}
      </span>
      {overrides && !isUsed && (
        <button
          ref={button}
          type="button"
          aria-describedby={caseName}
          className={buttonClass}
          onClick={() =>
            void change(async () => {
              const choice = await takeOver(db, set, letter, text)
              setChoices((old) => [...old, choice])
            })
          }
        >
          {t('learn.use')}
        </button>
      )}
      {undoable && (
        <button
          ref={button}
          type="button"
          aria-describedby={caseName}
          className={buttonClass}
          onClick={() =>
            void change(async () => {
              setChoices(await takeBack(db, undoable))
            })
          }
        >
          {t('letters.undo')}
        </button>
      )}
      {hasFailed && (
        <p role="alert" className="w-full pb-2 text-sm text-danger">
          {t('pairs.failed')}
        </p>
      )}
    </div>
  )
}
