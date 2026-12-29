// The place that was left, for every entry of the history (#134): where the page was scrolled to, what was open in it,
// and which entry it was opened from. In the session storage, so that a reload keeps it. Used through usePlace.ts.
import type { createBrowserRouter } from 'react-router'

type Router = ReturnType<typeof createBrowserRouter>

/** The link that was used, or one that was in view. It finds the place again when the page got another height meanwhile. */
type Anchor = { path: string; nth: number; top: number }
type Place = {
  path: string
  /** The entry that this one was opened from. `null` for a page opened by its address. */
  before: string | null
  y?: number
  anchor?: Anchor
  /** What was last opened from the list on this page. */
  opened?: string
  /** See `usePlaceState`. */
  state?: Record<string, unknown>
}

const STORE = 'blind-learner:places'
/** Whose data the places are about. */
const OWNER = 'blind-learner:places-owner'
const KEPT = 100
/** How long a place is looked for, in ms. Lists and fonts normally take a moment. */
const GIVE_UP_AFTER = 10_000
/** Never passed on the way back: whoever came through one of them did not leave the page before it for this one. */
const MAIN_PAGES = ['/', '/learn', '/pairs', '/train', '/scramble', '/settings']

let router: Router | undefined
let places = new Map<string, Place>()
let current = ''
let usedLink: HTMLAnchorElement | null = null

function load() {
  try {
    const stored = sessionStorage.getItem(STORE)
    if (stored) places = new Map(JSON.parse(stored) as [string, Place][])
  } catch {
    // Without the storage the places last until a reload.
  }
}
function store() {
  for (const key of places.keys()) {
    if (places.size <= KEPT) break
    if (key !== current) places.delete(key)
  }
  try {
    sessionStorage.setItem(STORE, JSON.stringify([...places]))
  } catch {
    // As above.
  }
}

/** Before the router is made: an entry opened by its address has no key yet, and all of these would be the same one. */
export function preparePlaces() {
  history.scrollRestoration = 'manual'
  const state = history.state as { key?: string } | null
  if (!state?.key) history.replaceState({ ...state, key: Math.random().toString(36).slice(2, 10) }, '')
  load()
}

/** Has to be the first to hear about a new page, while the one before is still on the screen. */
export function followPlaces(followed: Router) {
  router = followed
  const { key, pathname } = router.state.location
  current = key
  if (!places.has(key)) places.set(key, { path: pathname, before: null })
  router.subscribe(({ location, historyAction }) => {
    if (location.key === current) return
    const left = places.get(current)
    if (left) capture(left)
    letGo()
    // Wherever this leads: whoever waits to go back would leave it again.
    hasGone()
    const from = current
    const path = location.pathname
    current = location.key
    let place: Place
    if (historyAction === 'POP') place = places.get(current) ?? { path, before: null }
    else if (historyAction === 'PUSH') place = { path, before: from }
    else {
      place = left?.path === path ? { ...left, state: { ...left.state } } : { path, before: left?.before ?? null }
      places.delete(from)
    }
    const opened = (location.state as { opened?: string } | null)?.opened
    if (historyAction !== 'POP' && opened) Object.assign(place, { opened, y: 0, anchor: undefined })
    // The latest is the last one, because the first ones are dropped.
    places.delete(current)
    places.set(current, place)
    usedLink = null
    store()
  })

  const save = () => {
    const place = places.get(current)
    if (place) capture(place, true)
    store()
  }
  addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && save())
  // The page as it was, after other pages of the app were opened by their address in this tab.
  addEventListener('pageshow', (event) => event.persisted && load())
  addEventListener('popstate', hasGone)
  addEventListener('click', (event) => (usedLink = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('main a[href]') : null), true)
  // Whoever does something looks at the page as it is now.
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(type, stopLooking, { capture: true, passive: true })
  addEventListener('scroll', () => hasScrolled() && letGo(), { passive: true })
}

/** What a page starts with when it is opened anew: what it had last. Until a reload. */
const last = new Map<string, unknown>()
export const lastOf = <T>(name: string, initial: T) => (last.has(name) ? (last.get(name) as T) : initial)
export const setLast = (name: string, value: unknown) => void last.set(name, value)

/** How often the places were forgotten. What is on the screen starts again then. */
let forgotten = 0
const listeners = new Set<() => void>()
export const timesForgotten = {
  get: () => forgotten,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}

/** When the data goes: searches and the like are the user's. */
export function forgetPlaces() {
  last.clear()
  const path = places.get(current)?.path
  places = new Map(path === undefined ? [] : [[current, { path, before: null }]])
  store()
  forgotten++
  listeners.forEach((listener) => listener())
}

/** Data without an account goes on with the one that it is sent to. */
export function ownPlaces(owner: string | undefined) {
  try {
    const before = sessionStorage.getItem(OWNER)
    if (before && before !== owner) forgetPlaces()
    if (owner) sessionStorage.setItem(OWNER, owner)
    else sessionStorage.removeItem(OWNER)
  } catch {
    // Without the storage there is nothing that lasts.
  }
}

export const recall = (key: string, name: string) => places.get(key)?.state?.[name]
export function remember(key: string, name: string, value: unknown) {
  const place = places.get(key)
  if (place) (place.state ??= {})[name] = value
}

/** How far back the last page with this address is, without its search. 0 for the page itself, `null` if the user did not come from there. */
function stepsBackTo(address: string): number | null {
  const path = address.replace(/[?#].*/, '')
  let place = places.get(current)
  for (let steps = 0; place; steps++) {
    if (place.path === path) return steps
    if (steps > 0 && MAIN_PAGES.includes(place.path)) return null
    place = place.before === null ? undefined : places.get(place.before)
  }
  return null
}

/** Browsers drop the first entries of a long history, Chromium after 50. `undefined` if the browser does not say. */
function isStillThere(steps: number): boolean | undefined {
  const { navigation } = window as { navigation?: Navigation }
  const at = navigation?.currentEntry?.index
  return at === undefined || at < 0 ? undefined : steps <= at
}

/** The browser goes back a moment later. A second tap until then would go too far. */
let going: ReturnType<typeof setTimeout> | undefined
function hasGone() {
  clearTimeout(going)
  going = undefined
}
const TURN = 200
/** Waits in turns, because one long wait would also be over when the page was only busy. */
function wait(turns: number, giveUp: () => void) {
  going = setTimeout(() => {
    if (turns > 1) return wait(turns - 1, giveUp)
    hasGone()
    giveUp()
  }, TURN)
}

/**
 * Goes back in the history to the page with this address. Returns false if the user did not come from there, or the browser
 * has dropped it. Not every browser says so: `open` is called if it does not go back.
 */
export function goBackTo(address: string, open: () => void): boolean {
  if (going !== undefined) return true
  const steps = stepsBackTo(address)
  if (steps === null) return false
  const isThere = isStillThere(steps)
  if (isThere === false) return false
  if (steps > 0) {
    // An entry that is there needs no other way, however late the browser is.
    wait(5, isThere ? () => {} : open)
    void router!.navigate(-steps)
  }
  return true
}

/** For a page opened from a list: tells the list. */
export function tellOpened(address: string, name: string) {
  const steps = stepsBackTo(address)
  if (!steps) return
  let key = current
  for (let step = 0; step < steps; step++) key = places.get(key)!.before!
  places.get(key)!.opened = name
  store()
}
export const openedFrom = (key: string) => places.get(key)?.opened

// Scrolling.

const pathOfLink = (link: Element) => link.getAttribute('href')!.replace(/[?#].*/, '')
const linksTo = (path: string) => [...document.querySelectorAll('main a[href]')].filter((link) => pathOfLink(link) === path)

/** It moves with the page, and is on the screen. */
function canHold(link: Element) {
  const { top, bottom, height } = link.getBoundingClientRect()
  if (!height || bottom <= 0 || top >= innerHeight) return false
  for (let at: Element | null = link; at && at.localName !== 'main'; at = at.parentElement) {
    if (['sticky', 'fixed'].includes(getComputedStyle(at).position)) return false
  }
  return true
}

function findAnchor(): Anchor | undefined {
  const seen = [0.5, 0.3, 0.7].map((part) => document.elementFromPoint(innerWidth / 2, innerHeight * part)?.closest('main a[href]'))
  const link = [usedLink, ...seen].find((one) => one?.isConnected && canHold(one))
  if (!link) return undefined
  const path = pathOfLink(link)
  return { path, nth: linksTo(path).indexOf(link), top: link.getBoundingClientRect().top }
}

/** `isStaying`: only saved for a reload. */
function capture(place: Place, isStaying = false) {
  // Left before it was found: it is still the place.
  if (!goal || goal.isReached) {
    place.y = scrollY
    // At the top the header is in view, and stays there.
    place.anchor = scrollY > 0 ? findAnchor() : undefined
  }
  if (!isStaying) place.opened = undefined
}

function yOf({ y = 0, anchor }: Place) {
  const link = anchor && linksTo(anchor.path).at(anchor.nth)
  const box = link?.getBoundingClientRect()
  if (!box?.height) return y
  const now = box.top + scrollY - anchor!.top
  return Math.abs(now - y) < 1 ? y : now
}

/** What is being looked for. */
let goal: { place: Place; isReached: boolean; end: () => void } | null = null
/** Where the place was found, until the user scrolls. */
let heldAt: number | null = null
/** The item that was last opened from the list on the screen. */
let findItem: (() => HTMLElement | null) | null = null

/** Not by this file, and not because the page got shorter. */
function hasScrolled() {
  if (heldAt === null || Math.abs(scrollY - heldAt) <= 1) return false
  return scrollY > heldAt || scrollY < document.documentElement.scrollHeight - innerHeight - 1
}
/** The user has not scrolled since the place was found. */
export const isHeld = () => heldAt !== null && !hasScrolled()

function stopLooking() {
  goal?.end()
  goal = null
}
function letGo() {
  stopLooking()
  if (heldAt === null) return
  heldAt = null
  const place = places.get(current)
  if (place) place.opened = undefined
}

/** Between what is fixed at the top and at the bottom, which the item keeps clear of with its scroll margins. */
function isInView(item: HTMLElement) {
  const { top, bottom } = item.getBoundingClientRect()
  const { scrollMarginTop, scrollMarginBottom } = getComputedStyle(item)
  return top >= (parseFloat(scrollMarginTop) || 0) && bottom <= innerHeight - (parseFloat(scrollMarginBottom) || 0)
}

/** Again after every change of the height: lists, pictures and fonts come later. */
function look() {
  if (!goal) return
  if (hasScrolled()) return letGo()
  const y = yOf(goal.place)
  if (Math.abs(scrollY - y) >= 1) scrollTo(0, y)
  goal.isReached = Math.abs(scrollY - y) < 2
  const item = findItem?.()
  if (item && !isInView(item)) {
    item.scrollIntoView({ block: 'center' })
    goal.isReached = true
  }
  heldAt = scrollY
}

/** `find` has to be the same function all the time. Returns what ends it. */
export function showItem(find: () => HTMLElement | null) {
  findItem = find
  look()
  return () => {
    if (findItem === find) findItem = null
  }
}

/** For a page that has just been put on the screen: scrolls to its place, or to the top. */
export function showPlace() {
  if (!router) return
  const { historyAction, preventScrollReset } = router.state
  stopLooking()
  const place = places.get(current)
  if (place?.y !== undefined && (historyAction === 'POP' || place.opened !== undefined)) {
    heldAt = null
    const root = document.documentElement
    // The browser would move the page too when something above gets higher.
    root.style.overflowAnchor = 'none'
    const observer = new ResizeObserver(look)
    const timer = setTimeout(stopLooking, GIVE_UP_AFTER)
    goal = {
      place: { ...place },
      isReached: false,
      end: () => {
        root.style.overflowAnchor = ''
        observer.disconnect()
        clearTimeout(timer)
      },
    }
    look()
    observer.observe(document.body)
  } else if (!preventScrollReset) scrollTo(0, 0)
}
