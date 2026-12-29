import { useEffect } from 'react'
import { useBlocker } from 'react-router'

/** Going back does this instead, as long as there is an action. Only once on a page: the router has one blocker at a time. */
export function useBackAction(action: (() => void) | undefined) {
  const blocker = useBlocker(({ historyAction }) => {
    if (!action || historyAction !== 'POP') return false
    action()
    return true
  })
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset()
  }, [blocker])
}
