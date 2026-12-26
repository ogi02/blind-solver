import { useTranslation } from 'react-i18next'
import { toDisplay } from '../cube'
import { useUserSettings } from '../settings/store.ts'
import { exampleSound, exampleWord, pairsOf } from './examples.ts'
import { usePairs } from './pairs.ts'

type PairWordsProps = {
  type: 'edge' | 'corner'
  /** In Speffz letters. */
  memo: string
  /** Of the example words, so only shown with all of them. */
  story?: string
  /** The story is one scene in a memory palace. */
  isScene?: boolean
  /** In an example solve: closer together, and for edges only the sounds, next to words of the user. */
  isSolve?: boolean
}

/** What to remember for each pair of a memo: the user's own word or an example, and for edges a sound. */
export function PairWords({ type, memo, story, isScene, isSolve }: PairWordsProps) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const saved = usePairs()
  const isShort = isSolve && type === 'edge'
  const rows = pairsOf(memo).map((pair) => {
    const display = toDisplay(pair, letters)
    const own = saved?.get(display)?.word
    const word = own ?? (isShort ? undefined : exampleWord(pair, letters))
    return { display, own, word, sound: type === 'edge' ? exampleSound(pair, letters) : undefined }
  })
  const hasOnlyExamples = rows.every(({ own, word }) => word && !own)
  return (
    <>
      <dl className={`rounded-card border border-border bg-surface ${isShort ? 'grid grid-cols-2 py-1' : 'divide-y divide-surface-2'}`}>
        {rows.map(({ display, own, word, sound }) => (
          <div key={display} className={`flex min-h-11 items-center px-3.5 ${isShort ? 'gap-2' : 'gap-3.5'} ${isSolve ? 'py-1' : 'py-2'}`}>
            <dt lang="en" translate="no" className="w-9 shrink-0 font-mono text-lg font-bold text-accent-text">
              {display}
            </dt>
            <dd className="min-w-0 flex-1 wrap-anywhere">
              {sound && <span lang="en" className="block font-semibold">“{sound}”</span>}
              {word ? (
                <span className={sound ? 'text-[13px] text-muted' : 'font-semibold'}>
                  {sound && `${t('start.orWord')} `}
                  <span lang={own ? undefined : 'en'}>{word}</span>
                </span>
              ) : isShort && display.length === 1 ? (
                <span className="text-muted">{t('solves.justLetter')}</span>
              ) : (
                !(isShort && sound) && <span className="text-muted">{t(type === 'edge' ? 'start.makeSound' : 'start.makeWord')}</span>
              )}
              {own && <span className="ml-2 text-[13px] text-accent-text">{t('start.yourWord')}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {story && (hasOnlyExamples ? <p lang="en" className="rounded-card bg-surface-2 px-4 py-3 italic">{story}</p> : <p>{t(isScene ? 'multiblind.ownScene' : 'start.ownStory')}</p>)}
    </>
  )
}
