// The place that was left, for components. See place.ts.
import { createContext, useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useNavigate, type NavigateOptions } from 'react-router'
import { goBackTo, isHeld, openedFrom, recall, remember, showItem, tellOpened, timesForgotten } from './place.ts'

type PlaceContext = {
  /** The key of the entry in the history. */
  entry: string
  /** The entry was reached by going back or forward. */
  isBack: boolean
  /** Where on the page, so that equal things have names of their own. */
  scope: string
}
export const Place = createContext<PlaceContext>({ entry: '', isBack: false, scope: '' })

/** Like `useState`, for what has to be the same when the user comes back to this entry of the history, also after a reload. */
export function usePlaceState<T>(name: string, initial: T) {
  const { entry, isBack, scope } = useContext(Place)
  const id = scope + name
  const recalled = () => recall(entry, id) as T | undefined
  const forgotten = useSyncExternalStore(timesForgotten.subscribe, timesForgotten.get)
  const [held, setHeld] = useState(() => ({ entry, id, forgotten, value: recalled() ?? initial }))
  if (held.id !== id || held.forgotten !== forgotten) setHeld({ entry, id, forgotten, value: recalled() ?? initial })
  // The page can stay on the screen while the entry changes.
  else if (held.entry !== entry) setHeld({ entry, id, forgotten, value: (isBack ? recalled() : undefined) ?? held.value })
  const { value } = held
  useEffect(() => remember(entry, id, value), [entry, id, value])
  return [value, (next: T) => setHeld((old) => ({ ...old, value: next }))] as const
}

/** Leads back to the place that was left on the page with this address, or opens the page if the user did not come from there. */
export function useGoBack() {
  const navigate = useNavigate()
  return (to: string, options?: NavigateOptions) => {
    const open = () => void navigate(to, options)
    if (!goBackTo(to, open)) open()
  }
}

/** For a page opened from the list at `address`: the list shows this item when the user comes back. */
export function useTellOpened(address: string, name: string | undefined) {
  // Before the page is seen, so that it is known however soon the user leaves it.
  useLayoutEffect(() => {
    if (name !== undefined) tellOpened(address, name)
  }, [address, name])
}

/** What the title does not take the focus from. */
let shownItem: HTMLElement | null = null
function focusItem(item: HTMLElement | null) {
  shownItem = item
  item?.focus({ preventScroll: true })
}
export const hasShownItemFocus = () => shownItem !== null && document.activeElement === shownItem

/**
 * For a list: the item last opened from it has the focus and is in view. Returns its name. `find` has to be the same
 * function all the time. `otherwise` is for a list that nothing was opened from.
 */
export function useShowOpened(find: (name: string) => HTMLElement | null, isReady = true, otherwise?: string) {
  const { entry } = useContext(Place)
  const [held, setHeld] = useState(() => ({ entry, name: openedFrom(entry) ?? otherwise }))
  if (held.entry !== entry) setHeld({ entry, name: openedFrom(entry) })
  const { name } = held
  useLayoutEffect(() => {
    if (!isReady || name === undefined) return
    const end = showItem(() => find(name))
    focusItem(find(name))
    return end
  }, [find, isReady, name])
  // What was just saved can take the item out of the list a moment later. Then `find` has another one.
  useLayoutEffect(() => {
    if (name !== undefined && shownItem && !shownItem.isConnected && document.activeElement === document.body && isHeld()) focusItem(find(name))
  })
  return name
}
