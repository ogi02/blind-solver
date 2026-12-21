import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device')) {
      localStorage.setItem('blind-learner:device', JSON.stringify({ language: 'en', theme: 'dark', setupDone: true }))
    }
  }),
)

const MOVES = /^([UDLRFB]w?[2']? ?)+$/
/** The scramble of the single events. */
const scramble = (page: Page) => page.getByRole('main').locator('p.font-mono')
const rows = (page: Page) => page.getByRole('main').getByRole('listitem')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const event = (page: Page, name: string) => page.getByRole('radio', { name })
const problems = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((node) => node.target).join(' | ')}`)

test('makes scrambles for every event, and remembers the event and its scramble', async ({ page }) => {
  const workers: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/scramble.worker-')) workers.push(request.url())
  })
  await page.goto('/scramble')
  await expect(event(page, '3BLD')).toBeChecked()
  for (const [name, fewest, most] of [
    ['3BLD', 15, 25],
    ['4BLD', 30, 60],
    ['5BLD', 60, 60],
    ['3x3 corners', 5, 25],
    ['3x3 edges', 5, 25],
  ] as const) {
    await event(page, name).check()
    await expect(page.getByRole('heading', { name: `${name} · #1` })).toBeVisible({ timeout: 25_000 })
    await expect(scramble(page)).toHaveText(MOVES)
    const moves = (await scramble(page).innerText()).split(' ').length
    expect(moves, name).toBeGreaterThanOrEqual(fewest)
    expect(moves, name).toBeLessThanOrEqual(most)
  }
  // One for 4x4 and one for the rest. More would mean that cubing.js's own worker starts ours again.
  expect(workers).toHaveLength(2)

  const first = await scramble(page).innerText()
  await button(page, 'New scramble').click()
  await expect(page.getByRole('heading', { name: '3x3 edges · #2' })).toBeVisible()
  const second = await scramble(page).innerText()
  expect(second).not.toBe(first)
  await page.reload()
  await expect(event(page, '3x3 edges')).toBeChecked()
  await expect(scramble(page)).toHaveText(second)
})

test('shows a scramble only once it is saved', async ({ page }) => {
  await page.goto('/scramble')
  await expect(page.getByRole('heading', { name: '3BLD · #1' })).toBeVisible({ timeout: 25_000 })
  // Keeps the database busy, so that saving has to wait.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('blind-learner-scrambles')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const store = open.result.transaction('sets', 'readwrite').objectStore('sets')
          let isHeld = true
          addEventListener('release', () => (isHeld = false))
          const hold = () => {
            store.count().onsuccess = () => {
              resolve()
              if (isHeld) hold()
            }
          }
          hold()
        }
      }),
  )
  await button(page, 'New scramble').click()
  await expect(page.getByText('Making a scramble…')).toBeVisible()
  await page.evaluate(() => dispatchEvent(new Event('release')))
  await expect(page.getByRole('heading', { name: '3BLD · #2' })).toBeVisible()
  const second = await scramble(page).innerText()
  await page.reload()
  await expect(scramble(page)).toHaveText(second)
})

test.describe('with the clipboard', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

  test('MBLD: any number of cubes, copied as a numbered list', async ({ page }) => {
    await page.goto('/scramble')
    await page.getByRole('link', { name: 'MBLD' }).click()
    await expect(page.getByRole('heading', { name: 'MBLD', level: 1 })).toBeFocused()
    await expect(button(page, 'Copy all')).toBeEnabled({ timeout: 25_000 })
    await expect(rows(page)).toHaveCount(8)
    const cubes = page.getByRole('textbox', { name: 'Number of cubes' })
    const before = await rows(page).allInnerTexts()
    await button(page, 'Fewer cubes').click()
    await expect(rows(page)).toHaveCount(7)
    await cubes.fill('12')
    await cubes.press('Enter')
    await expect(rows(page)).toHaveCount(12)
    // The cubes that were there stay.
    expect((await rows(page).allInnerTexts()).slice(0, 7)).toEqual(before.slice(0, 7))
    // Not a number of cubes.
    await cubes.fill('101')
    await cubes.blur()
    await expect(cubes).toHaveValue('12')

    await button(page, 'Copy all').click()
    await expect(page.getByText('Copied.')).toBeVisible()
    const lines = (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/)
    expect(lines).toHaveLength(12)
    for (const [i, line] of lines.entries()) {
      expect(line.startsWith(`${i + 1}. `)).toBe(true)
      expect(line.replace(/^\d+\. /, '')).toMatch(MOVES)
    }

    // Opens here again, and going back leads to the other events.
    await page.goto('/scramble')
    await expect(page).toHaveURL('/scramble/mbld')
    await expect(rows(page)).toHaveCount(12)
    await page.getByRole('link', { name: 'Back' }).click()
    await expect(event(page, '3BLD')).toBeChecked()
    await page.reload()
    await expect(page).toHaveURL('/scramble')
  })
})

test('a large MBLD set shows its progress and can be cancelled', async ({ page }) => {
  await page.goto('/scramble/mbld')
  await expect(button(page, 'Copy all')).toBeEnabled({ timeout: 25_000 })
  const before = await rows(page).allInnerTexts()
  const cubes = page.getByRole('textbox', { name: 'Number of cubes' })
  await cubes.fill('100')
  await cubes.press('Enter')
  await expect(page.getByRole('progressbar')).toBeVisible()
  await expect(page.getByText(/^\d+\/100$/)).toBeVisible()
  await button(page, 'Cancel').click()
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  await expect(cubes).toHaveValue('8')
  expect(await rows(page).allInnerTexts()).toEqual(before)
})

test('where copying is blocked, the scramble is selected', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.goto('/scramble')
  await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
  await button(page, 'Copy').click()
  await expect(page.getByText(/Copying is blocked/)).toBeVisible()
  expect(await page.evaluate(() => getSelection()?.toString())).toBe(await scramble(page).innerText())
})

test('keeps the last 20 sets before the current one, and clears them', async ({ page }) => {
  await page.goto('/scramble')
  await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
  const first = await scramble(page).innerText()
  for (let number = 2; number <= 22; number++) {
    await button(page, 'New scramble').click()
    await expect(page.getByRole('heading', { name: `3BLD · #${number}`, exact: true })).toBeVisible()
  }
  const current = await scramble(page).innerText()
  await page.getByRole('link', { name: 'Previous scrambles' }).click()
  await expect(rows(page)).toHaveCount(20)
  await expect(page.getByText(first)).toHaveCount(0)
  await expect(page.getByText(current)).toHaveCount(0)
  expect(await problems(page)).toEqual([])

  await button(page, 'Clear history').click()
  expect(await problems(page)).toEqual([])
  await page.getByRole('dialog').getByRole('button', { name: 'Clear history' }).click()
  await expect(page.getByText('The scrambles before the current ones appear here.')).toBeVisible()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(scramble(page)).toHaveText(current)

  // On this device only: not among the records that are synced and backed up.
  const kinds = await page.evaluate(
    () =>
      new Promise<unknown[]>((resolve, reject) => {
        const open = indexedDB.open('blind-learner')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const all = open.result.transaction('records').objectStore('records').getAll()
          all.onsuccess = () => resolve(all.result.map(({ kind }) => kind))
        }
      }),
  )
  expect(kinds.filter((kind) => kind !== 'setting')).toEqual([])
})

test('says when a scramble cannot be made, and tries again', async ({ page }) => {
  await page.route('**/scramble.worker-*.js', (route) => route.abort())
  await page.goto('/scramble')
  await expect(page.getByRole('alert')).toContainText('could not be made')
  await expect(button(page, 'Copy')).toBeDisabled()
  expect(await problems(page)).toEqual([])
  await page.unroute('**/scramble.worker-*.js')
  await button(page, 'Try again').click()
  await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('keeps the screen on, unless that is switched off', async ({ page }) => {
  await page.addInitScript(() => {
    const request = () => Promise.resolve(Object.assign(new EventTarget(), { release: () => Promise.resolve() }))
    Object.defineProperty(navigator, 'wakeLock', { value: { request } })
  })
  await page.goto('/scramble')
  await expect(page.getByText('Screen stays on')).toBeVisible()
  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Keep the screen on' }).click()
  await page.goto('/scramble')
  await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
  await expect(page.getByText('Screen stays on')).toHaveCount(0)
})

test('works offline for every event, without having been opened before', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.goto('/scramble')
  for (const name of ['3BLD', '4BLD', '5BLD', '3x3 corners', '3x3 edges']) {
    await event(page, name).check()
    await expect(page.getByRole('heading', { name: `${name} · #1` })).toBeVisible({ timeout: 25_000 })
    await expect(scramble(page)).toHaveText(MOVES)
  }
})

test.describe('in two tabs', () => {
  // A service worker would answer instead of the route below.
  test.use({ serviceWorkers: 'block' })

  test('a scramble from the other tab does not stop this one', async ({ page, context }) => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/scramble.worker-*.js', async (route) => {
      await held
      await route.continue()
    })
    await page.goto('/scramble')
    await expect(page.getByText('Making a scramble…')).toBeVisible()
    const other = await context.newPage()
    await other.goto('/scramble')
    await expect(scramble(other)).toHaveText(MOVES, { timeout: 25_000 })
    // Long enough for the other tab's scramble to arrive here.
    await page.waitForTimeout(500)
    release()
    await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
    await expect(page.getByText('Making a scramble…')).toHaveCount(0)
  })
})

for (const language of ['en', 'bg']) {
  for (const theme of ['dark', 'light']) {
    test(`is accessible with scrambles shown: ${language}, ${theme}`, async ({ page }) => {
      await page.addInitScript(
        (value) => localStorage.setItem('blind-learner:device', value),
        JSON.stringify({ language, theme, setupDone: true }),
      )
      await page.goto('/scramble')
      await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
      expect(await problems(page)).toEqual([])
      await page.getByRole('main').getByRole('button').last().click()
      await expect(page.getByRole('heading', { name: '3BLD · #2' })).toBeVisible()
      await page.goto('/scramble/mbld')
      await expect(rows(page)).toHaveCount(8, { timeout: 25_000 })
      expect(await problems(page)).toEqual([])
      await page.goto('/scramble/history')
      await expect(rows(page)).toHaveCount(1)
      expect(await problems(page)).toEqual([])
    })
  }
}
