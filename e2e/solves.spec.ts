import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const setUp = (page: Page, device: object = {}, letters = 'ABCDEFGHIJKLMNOPQRSTUVWX') =>
  page.addInitScript(
    ([settings, scheme]) => {
      if (localStorage.getItem('blind-learner:device')) return
      localStorage.setItem('blind-learner:device', settings)
      localStorage.setItem('blind-learner:settings', JSON.stringify({ letters: scheme }))
    },
    [JSON.stringify({ language: 'en', theme: 'dark', setupDone: true, ...device }), letters] as const,
  )
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const part = (page: Page, name: string) => page.getByRole('group', { name: 'Parts of the solve' }).getByRole('button', { name, exact: true })
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
/** Waits until a record is in the database, since a page that is left at once does not save it. */
const stored = (page: Page, id: string, data: unknown) =>
  expect
    .poll(() =>
      page.evaluate(
        (key) =>
          new Promise((resolve, reject) => {
            const opening = indexedDB.open('blind-learner')
            opening.onerror = () => reject(opening.error)
            opening.onsuccess = () => {
              const database = opening.result
              const reading = database.transaction('records').objectStore('records').get(['lesson', key])
              reading.onsuccess = () => {
                database.close()
                resolve(reading.result?.data)
              }
              reading.onerror = () => reject(reading.error)
            }
          }),
        id,
      ),
    )
    .toEqual(data)
const row = (page: Page, name: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: name })

test('from the path to a solve, which is left, resumed, finished and marked', async ({ page }) => {
  await setUp(page)
  await page.goto('/learn')
  await page.getByRole('link', { name: 'Example solves' }).click()
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(10)
  await isAccessible(page)
  await page.getByRole('link', { name: /One cycle each How to/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('1. One cycle each')
  await expect(button(page, 'Start again')).toHaveCount(0)
  await button(page, 'Next').click()
  await expect(page.getByText('Here they are UFL, UFR, DBL.')).toBeVisible()
  await part(page, 'Solve edges').click()
  await button(page, 'Next').click()
  await expect(page.getByText('Edge 2 of 6: K (FD)')).toBeVisible()
  await expect(page.getByText('K (FD) is solved. The buffer now has the piece of N (RB).')).toBeVisible()

  // Back to the list, to Learn, and again to the same step.
  await page.getByRole('link', { name: 'Back', exact: true }).click()
  await expect(row(page, 'How to spot')).toContainText('Started')
  await page.getByRole('link', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL('/learn')
  await stored(page, 'solves/1-place', { part: 'solveEdges', letter: 2, more: 0 })
  await page.goto('/learn/path/solves/1')
  await expect(page.getByText('Edge 2 of 6: K (FD)')).toBeVisible()
  await expect(part(page, 'Solve edges')).toHaveAttribute('aria-current', 'step')
  await button(page, 'Start again').click()
  await expect(page.getByText(/^Hold the cube/)).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()

  await part(page, 'Solve corners').click()
  for (let i = 0; i < 3; i++) await button(page, 'Next').click()
  await expect(page.getByText('The cube is solved.')).toBeVisible()
  // The way on takes the place of the button, and its focus.
  await expect(button(page, 'Next')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Go to solve 2' })).toBeFocused()
  await stored(page, 'solves/1', 'path')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2. One cycle each, but longer')

  // It opens at the start, and keeps its mark after another look.
  await page.goto('/learn/path/solves/1')
  await expect(page.getByText(/^Hold the cube/)).toBeVisible()
  await button(page, 'Next').click()
  await page.getByRole('link', { name: 'Back', exact: true }).click()
  await expect(row(page, 'How to spot')).toContainText('Finished')
  await page.goto('/learn')
  await expect(page.getByRole('link', { name: /Example solves/ })).toContainText('1 of 10 finished')
  // The address from before the path.
  await page.goto('/learn/solves/3')
  await expect(page).toHaveURL('/learn/path/solves/3')
  await page.goto('/learn/path/solves/11')
  await expect(page.getByRole('group', { name: 'Parts of the solve' })).toHaveCount(0)
})

test('"My cube looks different", with the keyboard, offline', async ({ page, context }) => {
  await setUp(page)
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.goto('/learn/path/solves/9')
  await part(page, 'Solve edges').click()
  const help = button(page, 'My cube looks different')
  await help.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Which one looks like your cube?' })).toBeFocused()
  const mistakes = page.getByRole('region', { name: 'Which one looks like your cube?' }).getByRole('listitem')
  await expect(mistakes).toHaveCount(4)
  await expect(mistakes.nth(0)).toContainText("You didn't undo the setupDo this now:L2 D Lw")
  await expect(mistakes.nth(3)).toContainText('You did W (DB) instead of S (BD)')
  await isAccessible(page)
  await button(page, 'My cube is right again').click()
  await expect(help).toBeFocused()

  // D has no setup, so nothing about undoing it.
  for (let i = 0; i < 6; i++) await button(page, 'Next').click()
  await expect(page.getByText('Edge 7 of 13: D (UL)')).toBeVisible()
  await help.click()
  await expect(mistakes).toHaveCount(1)
  await button(page, 'My cube is right again').click()
  await part(page, 'Parity').click()
  await expect(page.getByText(/The parity algorithm puts UBR and UFR back/)).toBeVisible()
  await help.click()
  await expect(mistakes).toHaveCount(2)
  await button(page, 'Start again from the scramble').click()
  await expect(page.getByText(/^Hold the cube/)).toBeVisible()
})

test('changed letters and own words', { tag: '@phone' }, async ({ page }) => {
  await setUp(page, {}, 'ABCDEFGHIJKLMNOPQRSTUVZX')
  await page.goto('/pairs/HI')
  await page.getByLabel('Word', { exact: true }).fill('hiccup')
  await button(page, 'Save').click()
  await expect(page.getByRole('link', { name: /^HI ?: ?hiccup$/ })).toBeVisible()
  await page.goto('/learn/path/solves/9')
  await part(page, 'Edge memo').click()
  await button(page, 'Back').click()
  const words = page.getByRole('main').locator('dl')
  await expect(words).toContainText('HIhiccupyour word')
  // Z instead of W.
  await expect(words).toContainText('CZMake your own word')
  await expect(words).toContainText('Vvase')
  await part(page, 'Solve edges').click()
  await button(page, 'Back').click()
  await expect(words).toContainText('SL“sell”')
  await expect(words).toContainText('Tjust the letter')
})

test('every step fits a small phone, in Bulgarian and the light theme', async ({ page }) => {
  await setUp(page, { language: 'bg', theme: 'light' })
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/learn/path/solves/9')
  const next = button(page, 'Напред')
  await expect(next).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await isAccessible(page)
  const top = (await next.boundingBox())!.y
  let count = 1
  const last = page.getByRole('link', { name: 'Към нареждане 10' })
  for (; !(await last.isVisible()); count++) {
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])
    expect(size, `step ${count}`).toEqual([360, 640])
    expect((await next.boundingBox())!.y).toBe(top)
    await next.click()
  }
  expect(count).toBe(50)
  // The link has the place of the button.
  expect((await last.boundingBox())!.y).toBe(top)
  await isAccessible(page)

  // At the bottom on a tall phone too.
  await page.setViewportSize({ width: 430, height: 932 })
  await expect.poll(async () => { const box = (await last.boundingBox())!; return box.y + box.height }).toBe(920)
})

for (const [address, keepAwake] of [['/learn/path/solves/2', true], ['/learn/path/solves/2', false], ['/learn/path/corners/compare', true]] as const) {
  test(`the screen ${keepAwake ? 'stays on until the solve is left' : 'may turn off'}, like in the scrambler: ${address}`, { tag: '@phone' }, async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'wakeLock', {
        value: {
          request: async () => {
            const { dataset } = document.documentElement
            const count = (change: number) => (dataset.locks = `${Number(dataset.locks ?? 0) + change}`)
            count(1)
            return Object.assign(new EventTarget(), { release: async () => void count(-1) })
          },
        },
      })
    })
    await setUp(page, { scramble: { event: '3bld', mbld: false, cubes: 2, keepAwake } })
    await page.goto(address)
    await expect(page.getByText(/^Hold the cube/)).toBeVisible()
    if (!keepAwake) return expect(page.locator('html[data-locks]')).toHaveCount(0)
    await expect(page.locator('html')).toHaveAttribute('data-locks', '1')
    await page.getByRole('link', { name: 'Back', exact: true }).click()
    await expect(page.getByText(/^Hold the cube/)).toHaveCount(0)
    await expect(page.locator('html')).toHaveAttribute('data-locks', '0')
  })
}

test('the arrow keys: a step on and back, not past the ends, and not while the help is open', async ({ page }) => {
  await setUp(page)
  await page.goto('/learn/path/solves/1')
  const text = page.getByRole('main').locator('[aria-live]')
  const scramble = page.getByText(/^Hold the cube/)
  await expect(scramble).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(scramble).toBeVisible()
  await page.keyboard.press('Alt+ArrowRight')
  await expect(scramble).toBeVisible()
  await page.keyboard.down('ArrowRight')
  await expect(scramble).toHaveCount(0)
  const second = await text.textContent()
  for (let i = 0; i < 5; i++) await page.keyboard.down('ArrowRight')
  await page.keyboard.up('ArrowRight')
  expect(await text.textContent()).toBe(second)
  await page.keyboard.press('ArrowLeft')
  await expect(scramble).toBeVisible()

  await part(page, 'Solve edges').click()
  const edge = page.getByText(/^Edge 1 of 6/)
  await expect(edge).toBeVisible()
  await button(page, 'My cube looks different').click()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('heading', { name: 'Which one looks like your cube?' })).toBeVisible()
  await button(page, 'My cube is right again').click()
  await expect(edge).toBeVisible()

  await part(page, 'Solve corners').click()
  const last = page.getByRole('link', { name: 'Go to solve 2' })
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  await expect(last).toBeFocused()
  await expect(page).toHaveURL('/learn/path/solves/1')
  // The link is gone then, and "Next" has the focus.
  await page.keyboard.press('ArrowLeft')
  await expect(last).toHaveCount(0)
  await expect(button(page, 'Next')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(last).toBeFocused()
})
