import { useEffect, useImperativeHandle, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { primaryButton, secondaryButton } from '../components/controls.tsx'
import { Dialog } from '../components/Dialog.tsx'
import { DiscardDialog } from '../components/DiscardQuestion.tsx'
import { useUnloadQuestion } from '../components/useUnloadQuestion.ts'
import { PairFields, SaveMessage } from '../pairs/PairFields.tsx'
import { cleanWord, type Pairs } from '../pairs/pairs.ts'
import { ignoreHeldEnter, usePairDraft } from '../pairs/usePairDraft.ts'

export type CardEditorHandle = {
  /** Closes the editor, and asks first if something was changed. */
  back: () => void
}

type CardEditorProps = {
  ref: Ref<CardEditorHandle>
  pair: string
  pairs: Pairs
  onSaved?: (saved: { word: string; note: string }) => void
  onClose: () => void
}

/** The word and note of a flashcard, over its session. */
export function CardEditor({ ref, pair, pairs, onSaved, onClose }: CardEditorProps) {
  const { t } = useTranslation()
  const draft = usePairDraft(pair, pairs)
  const { stored, isChanged } = draft
  const [isAsking, setAsking] = useState(false)
  const back = () => (isChanged ? setAsking(true) : onClose())
  useImperativeHandle(ref, () => ({ back }))
  useUnloadQuestion(isChanged)

  // Open until the session has the new word too, which is a moment after it is saved: a grade belongs to a word.
  const [replaced, setReplaced] = useState<{ changedAt?: number } | null>(null)
  const isDone = replaced !== null && stored?.changedAt !== replaced.changedAt
  useEffect(() => {
    if (isDone) onClose()
  })

  const save = async () => {
    if (!(await draft.save())) return
    onSaved?.({ word: cleanWord(draft.word), note: draft.note.trim() })
    if (isChanged) setReplaced({ changedAt: stored?.changedAt })
    else onClose()
  }

  return (
    <>
      <Dialog title={t('pairs.edit')} onClose={back}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
          onKeyDown={ignoreHeldEnter}
          noValidate
          className="flex flex-col gap-3.5"
        >
          <PairFields
            draft={draft}
            heading={<p className="font-mono text-[40px] leading-none font-bold tracking-[6px]">{pair}</p>}
          />
          <div>
            <SaveMessage message={draft.message} />
            <div className="flex gap-2.5">
              <button type="button" className={`${secondaryButton} flex-1`} onClick={onClose}>
                {t('common.cancel')}
              </button>
              <button type="submit" className={`${primaryButton} flex-2`}>
                {t('pairs.save')}
              </button>
            </div>
          </div>
        </form>
      </Dialog>
      {isAsking && <DiscardDialog text={t('pairs.unsavedText', { pair })} onKeep={() => setAsking(false)} onDiscard={onClose} />}
    </>
  )
}
