import { useEffect, useState } from 'react'
import { db } from '../data/db.ts'
import { useAccount } from '../sync/account.ts'

/** Not the grades of algs, from the trainer before #99. */
export const isCardReview = (id: string) => /^(pair|word)\//.test(id)

const hasReviews = async () =>
  (await db.records.where('kind').equals('reviewLog').filter(({ id, deleted }) => !deleted && isCardReview(id)).first()) !== undefined

/**
 * Whether no other device can have a review of a flashcard that this one does not show yet. The screen looks at its own
 * reviews itself. With an account, false until the first sync since the app was opened, and also after it if there are any.
 */
export function useNoReviews(): boolean {
  const { email, isKnown, status } = useAccount()
  const hasSynced = isKnown && email !== null && status === 'synced'
  // For whom it is certain. It stays so during the next syncs.
  const [checked, setChecked] = useState<string | null>(null)
  useEffect(() => {
    if (!hasSynced) return
    let isGone = false
    // Asks the database itself, because what the screen knows can be older than the sync.
    hasReviews().then(
      (found) => {
        if (!isGone) setChecked(found ? null : email)
      },
      () => {},
    )
    return () => {
      isGone = true
    }
  }, [hasSynced, email])
  return isKnown && checked === email
}
