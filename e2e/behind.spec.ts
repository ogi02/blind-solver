// The path in Learn as one row, for those who have it behind them (#128).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const learning = (edge: string[]) => ({ edge, corner: ['op'], wing: [], xcenter: [], tcenter: [] })
const M2 = learning(['op', 'm2'])
const start = (page: Page, methods = M2, language = 'en') =>
  page.addInitScript(
    ([lang, stored]) => {
      if (localStorage.getItem('blind-learner:device')) return
      localStorage.setItem('blind-learner:device', JSON.stringify({ language: lang, theme: 'dark', setupDone: true }))
      localStorage.setItem('blind-learner:settings', stored)
    },
    [language, JSON.stringify({ learning: methods, active: { edge: methods.edge.at(-1), corner: 'op', wing: 'none', xcenter: 'none', tcenter: 'none' } })],
  )
/** Before a page is opened: one that is open hears only of what the app itself writes. */
const store = (page: Page, records: Record<string, boolean>) =>
  page.evaluate(async (all) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const opening = indexedDB.open('blind-learner')
      opening.onsuccess = () => resolve(opening.result)
      opening.onerror = () => reject(opening.error)
    })
    const writing = database.transaction('records', 'readwrite')
    for (const [id, isThere] of Object.entries(all))
      writing.objectStore('records').put({ kind: 'lesson', id, data: 'path', deleted: !isThere, updatedAt: Date.now(), dirty: 1 })
    await new Promise((resolve) => (writing.oncomplete = resolve))
    database.close()
  }, records)
const home = async (page: Page) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: /^(Add words|Добави думи)$/ })).toBeVisible()
}
const CLOSED = 'start/closed'
const DONE = { 'start/stage-whole': true, 'start/stage-wholeBlind': true, 'path/next': true }
const row = (page: Page) => page.getByRole('button', { name: 'The way to your first blind solve' })
const step = (page: Page, name: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: name })
const learn = (page: Page) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Learn' }).click()

test('after closing the card, the steps are one row that stays open once it was opened', async ({ page }) => {
  await start(page)
  await page.goto('/learn')
  await expect(step(page, 'OP corners')).toBeVisible()
  await expect(row(page)).toHaveCount(0)
  await home(page)
  await page.getByRole('button', { name: /^Close for good/ }).click()
  await expect(page.getByText('You can find the steps in Learn.')).toBeVisible()
  await learn(page)
  await expect(row(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(row(page)).toHaveAccessibleName('The way to your first blind solve Step 1 of 8: Start here')
  await expect(step(page, 'OP corners')).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('link').first()).toContainText('When a solve fails')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  for (const key of ['Enter', 'Space']) {
    await row(page).press(key)
    await expect(row(page)).toHaveAttribute('aria-expanded', 'true')
    await expect(row(page)).toBeFocused()
    await expect(step(page, 'Start here').getByRole('link')).toHaveAttribute('aria-current', 'step')
    await row(page).press(key)
    await expect(row(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(row(page)).toBeFocused()
  }
  await row(page).click()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await step(page, 'OP corners').getByRole('link').click()
  await page.getByRole('link', { name: 'Back', exact: true }).click()
  await expect(row(page)).toHaveAttribute('aria-expanded', 'true')
  // A reload keeps the place (#134). Opened again after it, Learn starts with the row closed.
  await page.reload()
  await expect(row(page)).toHaveAttribute('aria-expanded', 'true')
  await home(page)
  await learn(page)
  await expect(row(page)).toHaveAttribute('aria-expanded', 'false')
})

test('who learns only OP keeps the steps', async ({ page }) => {
  await start(page, learning(['op']))
  await home(page)
  await store(page, { ...DONE, [CLOSED]: true })
  await page.goto('/learn')
  await expect(step(page, 'OP corners')).toBeVisible()
  await expect(row(page)).toHaveCount(0)
})

test('a sync changes nothing while Learn is on the screen', { tag: '@phone' }, async ({ page }) => {
  await start(page)
  await home(page)
  await store(page, { 'path/corners': true })
  await page.goto('/learn')
  await expect(step(page, 'OP corners')).toContainText('Open')
  // The card is closed elsewhere, and then a step is finished there. Another tab, which reaches this one like a sync does.
  const other = await page.context().newPage()
  await other.goto('/')
  await other.getByRole('button', { name: /^Close for good/ }).click()
  await expect(other.getByText('You can find the steps in Learn.')).toBeVisible()
  await other.goto('/learn/path/letters')
  await other.getByRole('link', { name: /^Next: / }).click()
  await expect(step(page, 'Letters')).toContainText('Done')
  await expect(row(page)).toHaveCount(0)
  await home(page)
  await page.goto('/learn')
  await expect(row(page)).toHaveAccessibleName('The way to your first blind solve Step 5 of 8: OP edges')
  // And brought back there.
  await store(page, { [CLOSED]: false })
  await other.goto('/learn/path/edges?chapter=practice')
  await other.getByRole('link', { name: 'Next: Example solves' }).click()
  await expect(row(page)).toHaveAccessibleName('The way to your first blind solve Step 6 of 8: Example solves')
  await expect(row(page)).toHaveAttribute('aria-expanded', 'false')
  await page.goto('/learn')
  await expect(step(page, 'OP corners')).toBeVisible()
  await expect(row(page)).toHaveCount(0)
})

test('"Finish" at the end of the path leads to the row', async ({ page }) => {
  await start(page)
  await home(page)
  await store(page, { 'start/stage-whole': true, 'start/stage-wholeBlind': true })
  await page.goto('/learn/path/next')
  await page.getByRole('link', { name: 'Finish' }).click()
  await expect(row(page)).toHaveAccessibleName('The way to your first blind solve 8 steps')
})

test('neither the steps nor the row are shown before it is known which', { tag: '@phone' }, async ({ page }) => {
  await start(page)
  await home(page)
  await store(page, { [CLOSED]: true })
  await page.addInitScript(() => {
    const seen: string[] = []
    Object.assign(window, { seen })
    const look = () => {
      const main = document.querySelector('main')
      const now = main?.querySelector('ol') ? 'steps' : main?.querySelector('h2 button') ? 'row' : main?.querySelector('a') ? 'other' : null
      if (now && seen.at(-1) !== now) seen.push(now)
    }
    new MutationObserver(look).observe(document, { childList: true, subtree: true })
  })
  await page.goto('/learn')
  await expect(row(page)).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(['row'])
  // A reload finds its place again.
  await page.getByRole('radio', { name: 'All methods' }).check()
  await page.setViewportSize({ width: 360, height: 300 })
  await page.evaluate(() => window.scrollTo(0, 150))
  await page.reload()
  await expect(row(page)).toBeAttached()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(150)
})

for (const language of ['en', 'bg']) {
  test(`the M2 lesson is in view on a small phone: ${language}`, async ({ page }) => {
    await start(page, M2, language)
    await page.setViewportSize({ width: 360, height: 640 })
    await home(page)
    await store(page, { [CLOSED]: true })
    await page.goto('/learn')
    const box = (await page.getByRole('main').getByRole('link', { name: /^M2/ }).boundingBox())!
    const nav = (await page.getByRole('navigation').filter({ visible: true }).boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual(nav.y)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
}

test('if the database does not answer, the steps are open, and stay so when it does', { tag: '@phone' }, async ({ page }) => {
  test.slow()
  await start(page)
  await home(page)
  await store(page, { [CLOSED]: true, 'path/letters': true })
  await page.addInitScript(() => {
    // Opens for real only once it is let go.
    const open = indexedDB.open.bind(indexedDB)
    const waiting: (() => void)[] = []
    let isFree = false
    Object.assign(window, {
      letGo: () => {
        isFree = true
        waiting.forEach((go) => go())
      },
    })
    IDBFactory.prototype.open = (...args) => {
      if (isFree) return open(...args)
      let real: IDBOpenDBRequest | undefined
      const request = {
        get result() { return real!.result },
        get error() { return real!.error },
        get transaction() { return real!.transaction },
      } as IDBOpenDBRequest
      waiting.push(() => {
        real = open(...args)
        for (const name of ['onsuccess', 'onerror', 'onblocked', 'onupgradeneeded'] as const)
          real[name] = (event: Event) => (request[name] as ((event: Event) => void) | null)?.(event)
      })
      return request
    }
  })
  await page.goto('/learn')
  await expect(step(page, 'OP corners')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('link', { name: /^r2/ })).toBeVisible()
  await expect(step(page, 'Letters')).not.toContainText('Done')
  await page.evaluate(() => (window as unknown as { letGo: () => void }).letGo())
  await expect(step(page, 'Letters')).toContainText('Done')
  await expect(step(page, 'OP corners')).toBeVisible()
  await expect(row(page)).toHaveCount(0)
})
