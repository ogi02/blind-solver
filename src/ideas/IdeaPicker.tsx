import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { alsoUsedBy, cleanWord, type Pairs } from '../pairs/pairs.ts'
import { findIdeas, type WordList } from './ideas.ts'
import { loadWords } from './load.ts'

const PAGE = 8

type IdeaPickerProps = {
  pair: string
  /** The word that is chosen now. */
  word: string
  letters: string
  pairs: Pairs
  onPick: (word: string) => void
}

export function IdeaPicker({ pair, word, letters, pairs, onPick }: IdeaPickerProps) {
  const { t, i18n } = useTranslation()
  const [list, setList] = useState<WordList | 'failed' | null>(null)
  const [shown, setShown] = useState(PAGE)
  const title = useId()
  const buttons = useRef<HTMLUListElement>(null)

  const load = () => void loadWords().then(setList, () => setList('failed'))
  useEffect(load, [])

  const ideas = useMemo(() => {
    if (!list || list === 'failed') return []
    const all = findIdeas(list, pair).map((idea) => ({ idea, usedBy: alsoUsedBy(letters, pairs, pair, idea) }))
    return [...all.filter(({ usedBy }) => !usedBy.length), ...all.filter(({ usedBy }) => usedBy.length)]
  }, [list, pair, letters, pairs])

  // The button that was pressed can be gone, so the focus moves on to the first new idea.
  const firstNew = useRef<number | null>(null)
  useEffect(() => {
    if (firstNew.current === null) return
    buttons.current?.querySelectorAll('button')[firstNew.current]?.focus()
    firstNew.current = null
  }, [shown])

  const chosen = cleanWord(word).toLowerCase()
  return (
    <section aria-labelledby={title} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={title} className="text-sm font-medium">
          {t('ideas.title')}
        </h3>
        <span className="text-xs text-muted">{t('ideas.hint', { first: pair[0], second: pair[1] })}</span>
      </div>
      {list === null && (
        <p role="status" className="min-h-24 text-[13px] text-muted">
          {t('ideas.loading')}
        </p>
      )}
      {list === 'failed' && (
        <div role="status" className="text-[13px] text-muted">
          <p>{t('ideas.failed')}</p>
          <button type="button" className="min-h-11 text-sm font-semibold text-accent-text" onClick={() => {
              setList(null)
              load()
            }}
          >
            {t('ideas.retry')}
          </button>
        </div>
      )}
      {ideas.length > 0 && (
        <ul ref={buttons} lang="en" className="flex flex-wrap gap-2">
          {ideas.slice(0, shown).map(({ idea, usedBy }) => (
            <li key={idea}>
              <button
                type="button"
                aria-pressed={idea === chosen}
                onClick={() => onPick(idea)}
                className={`flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-border bg-surface px-3.5 text-sm aria-pressed:border-accent-strong aria-pressed:bg-accent aria-pressed:text-on-accent ${usedBy.length ? 'text-muted' : ''}`}
              >
                {idea}
                {usedBy.length > 0 && (
                  <span lang={i18n.language} className="text-[11px]">
                    {t('ideas.usedBy', { pairs: usedBy.join(', ') })}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {ideas.length > shown ? (
        <button
          type="button"
          className="min-h-11 self-start text-sm font-semibold text-accent-text"
          onClick={() => {
            firstNew.current = shown
            setShown(shown + PAGE)
          }}
        >
          {t('ideas.more')}
        </button>
      ) : (
        list !== null && list !== 'failed' && <p className="text-[13px] text-muted">{t('ideas.noMore')}</p>
      )}
    </section>
  )
}
