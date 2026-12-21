import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cleanWord, isPairOf, type Pairs } from '../pairs/pairs.ts'
import { findIdeas } from './ideas.ts'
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
  /** Words of other pairs last. The order stays while this is open, so that nothing moves under a finger. */
  const [ideas, setIdeas] = useState<string[] | 'failed' | null>(null)
  const [shown, setShown] = useState(PAGE)
  const title = useId()
  const section = useRef<HTMLElement>(null)
  const buttons = useRef<HTMLUListElement>(null)

  const usedBy = useMemo(() => {
    const result = new Map<string, string[]>()
    for (const other of [...pairs.keys()].filter((other) => other !== pair && isPairOf(letters, other)).sort()) {
      const used = pairs.get(other)!.word.toLowerCase()
      result.set(used, [...(result.get(used) ?? []), other])
    }
    return result
  }, [pair, letters, pairs])

  const load = () =>
    void loadWords().then(
      (list) => {
        const all = findIdeas(list, pair)
        setIdeas([...all.filter((idea) => !usedBy.has(idea)), ...all.filter((idea) => usedBy.has(idea))])
      },
      () => setIdeas('failed'),
    )
  // Once: the editor gives every pair its own picker.
  // oxlint-disable-next-line react/exhaustive-deps
  useEffect(load, [])

  // The button that was pressed can be gone, so the focus moves on to the first new idea.
  const firstNew = useRef<number | null>(null)
  useEffect(() => {
    if (firstNew.current === null) return
    buttons.current?.querySelectorAll('button')[firstNew.current]?.focus()
    firstNew.current = null
  }, [shown])

  const chosen = cleanWord(word).toLowerCase()
  return (
    <section ref={section} aria-labelledby={title} tabIndex={-1} className="outline-none flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={title} className="text-sm font-medium">
          {t('ideas.title')}
        </h3>
        <span className="text-xs text-muted">{t('ideas.hint', { first: pair[0], second: pair[1] })}</span>
      </div>
      {ideas === null && (
        <p role="status" className="min-h-24 text-[13px] text-muted">
          {t('ideas.loading')}
        </p>
      )}
      {ideas === 'failed' && (
        <div role="status" className="text-[13px] text-muted">
          <p>{t('ideas.failed')}</p>
          <button type="button" className="min-h-11 text-sm font-semibold text-accent-text" onClick={() => {
              setIdeas(null)
              // This button is gone in a moment.
              section.current?.focus()
              load()
            }}
          >
            {t('ideas.retry')}
          </button>
        </div>
      )}
      {Array.isArray(ideas) && ideas.length > 0 && (
        <ul ref={buttons} lang="en" className="flex flex-wrap gap-2">
          {ideas.slice(0, shown).map((idea) => (
            <li key={idea}>
              <button
                type="button"
                aria-pressed={idea === chosen}
                onClick={() => onPick(idea)}
                className={`flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-border bg-surface px-3.5 text-sm aria-pressed:border-accent-strong aria-pressed:bg-accent aria-pressed:text-on-accent ${usedBy.has(idea) ? 'text-muted' : ''}`}
              >
                {idea}
                {usedBy.has(idea) && (
                  <span lang={i18n.language} className="text-[11px]">
                    {t('ideas.usedBy', { pairs: usedBy.get(idea)!.join(', ') })}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {Array.isArray(ideas) && ideas.length > shown ? (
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
        Array.isArray(ideas) && <p className="text-[13px] text-muted">{t('ideas.noMore')}</p>
      )}
    </section>
  )
}
