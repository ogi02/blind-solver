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
}

/** What to remember for each pair of a memo: the user's own word or an example, and for edges a sound. */
export function PairWords({ type, memo, story }: PairWordsProps) {
  const { t } = useTranslation()
  const [{ letters }] = useUserSettings()
  const saved = usePairs()
  const rows = pairsOf(memo).map((pair) => {
    const display = toDisplay(pair, letters)
    const own = saved?.get(display)?.word
    return { display, own, word: own ?? exampleWord(pair, letters), sound: type === 'edge' ? exampleSound(pair, letters) : undefined }
  })
  const hasOnlyExamples = rows.every(({ own, word }) => word && !own)
  return (
    <>
      <dl className="divide-y divide-surface-2 rounded-card border border-border bg-surface">
        {rows.map(({ display, own, word, sound }) => (
          <div key={display} className="flex min-h-11 items-center gap-3.5 px-3.5 py-2">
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
              ) : (
                <span className="text-muted">{t(type === 'edge' ? 'start.makeSound' : 'start.makeWord')}</span>
              )}
              {own && <span className="ml-2 text-[13px] text-accent-text">{t('start.yourWord')}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {story && (hasOnlyExamples ? <p lang="en" className="rounded-card bg-surface-2 px-4 py-3 italic">{story}</p> : <p>{t('start.ownStory')}</p>)}
    </>
  )
}
