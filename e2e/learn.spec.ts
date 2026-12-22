import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device')) {
      localStorage.setItem('blind-learner:device', '{"language":"en","theme":"dark","setupDone":true}')
      localStorage.setItem('blind-learner:settings', '{"letters":"ABCDEFGHIJKLMNOPQRSTUVWZ"}')
    }
  })
})
const J_PERM = "R U R' F' R U R' U' R' F R2 U' R' U'"
const method = (page: Page) => page.getByRole('link', { name: /^Old Pochmann/ }).first()
const setup = (page: Page, position: string) => page.getByRole('main').getByRole('link', { name: position })
const field = (page: Page) => page.getByRole('textbox', { name: 'Your alg' })
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

test('read a lesson, stop halfway, and finish it', async ({ page }) => {
  await page.goto('/learn')
  await expect(page.getByText('M2')).toHaveCount(0)
  await page.getByRole('radio', { name: 'All methods' }).check()
  await expect(page.getByText('M2')).toBeVisible()
  await expect(method(page)).toContainText('Not started')
  await method(page).click()
  await expect(page.getByText('Chapter 1 of 7')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Previous' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Letters', level: 2 })).toBeFocused()
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Setup moves', level: 2 })).toBeInViewport()

  await page.getByRole('link', { name: 'Back' }).click()
  await expect(method(page)).toContainText('In progress · 29%')
  await page.reload()
  await method(page).click()
  await expect(page.getByText('Chapter 3 of 7')).toBeVisible()

  await page.getByRole('combobox', { name: 'Chapters' }).selectOption({ label: '6. Parity' })
  await expect(page.getByText('Then the parity alg')).toBeVisible()
  await page.getByRole('radio', { name: 'Advanced' }).check()
  await expect(page.getByText('Then the parity alg')).toHaveCount(0)
  await page.goBack()
  for (const chapter of [4, 5, 6, 7]) {
    await page.getByRole('link', { name: 'Next' }).click()
    await expect(page.getByText(`Chapter ${chapter} of 7`)).toBeVisible()
  }
  await page.getByRole('link', { name: 'Finish' }).click()
  await expect(method(page)).toContainText('Completed')
})

test('lessons and algs use the letters of the user', async ({ page }) => {
  await page.goto('/learn/edge/op?chapter=tracing')
  await expect(page.getByText('DP SH KI LN ZQ')).toBeVisible()
  await page.goto('/learn/edge/op?view=algs')
  await expect(setup(page, 'DL')).toHaveText(/^Z/)
  await setup(page, 'DL').click()
  await expect(page.getByRole('heading', { name: 'Alg for Z', level: 1 })).toBeFocused()
})

test('save an own alg, and go back to the one from the app', async ({ page }) => {
  await page.goto('/learn/edge/op?view=algs')
  await setup(page, 'UF').click()
  const save = page.getByRole('button', { name: 'Save' })
  await expect(save).toBeDisabled()
  await field(page).fill("L' x9")
  await expect(page.getByText('The number after a move can only be 2 or 3.')).toBeVisible()
  await field(page).fill("L'")
  await expect(page.getByText('This does not solve C, or it moves something else.')).toBeVisible()
  await expect(save).toBeDisabled()
  await isAccessible(page)
  await field(page).fill('Lw2 D L2')
  await expect(page.getByText('This is the alg from the app.')).toBeVisible()
  await expect(save).toBeDisabled()
  await field(page).fill(J_PERM)
  await expect(page.getByText('Solves C exactly.')).toBeVisible()
  await save.click()
  // The list is still at the same place.
  await expect(setup(page, 'UF')).toBeFocused()
  await expect(setup(page, 'UF')).toContainText(`${J_PERM}yours`)

  await page.reload()
  await setup(page, 'UF').click()
  await expect(field(page)).toHaveValue(J_PERM)
  await page.getByRole('button', { name: 'Use the alg from the app' }).click()
  await expect(setup(page, 'UF')).toContainText('Lw2 D L2')
  await expect(page.getByText('yours', { exact: true })).toHaveCount(0)
})

test('a setup is enough, and brackets work', async ({ page }) => {
  await page.goto('/learn/corner/op/V')
  await expect(page.getByText('No setup')).toBeVisible()
  await page.goto('/learn/edge/op/L')
  await field(page).fill("[U2: L']")
  await expect(page.getByText(/^This does not solve L/)).toBeVisible()
  await field(page).fill("L D D'")
  await expect(page.getByText(/^This does not solve L/)).toBeVisible()
  await field(page).fill("D D' L'")
  await expect(page.getByText('Solves L exactly, as a setup for the T-perm.')).toBeVisible()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(setup(page, 'FL')).toContainText("D D' L'")
})

test('algs typed without spaces fit on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
  await page.goto('/learn/edge/op/C')
  await field(page).fill(J_PERM.replaceAll(' ', ''))
  expect(await fits()).toBe(true)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(setup(page, 'UF')).toContainText(J_PERM)
  expect(await fits()).toBe(true)
  await setup(page, 'UF').click()
  await expect(field(page)).toHaveValue(J_PERM)
  // Even a text without any spaces breaks.
  await page.locator('main .font-mono[translate=no]').first().evaluate((alg) => (alg.textContent = 'RU'.repeat(100)))
  expect(await fits()).toBe(true)
})

test('the chapter stays open while looking at algs and tips', async ({ page }) => {
  await page.goto('/learn/edge/op?chapter=breaks')
  const views = page.getByRole('navigation', { name: 'Parts of this lesson' })
  await views.getByRole('link', { name: 'Tips & tricks' }).click()
  await expect(page.getByRole('heading', { name: 'No parity alg' })).toBeVisible()
  await views.getByRole('link', { name: 'Algs' }).click()
  await setup(page, 'FL').click()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(setup(page, 'FL')).toBeFocused()
  await views.getByRole('link', { name: 'Lesson' }).click()
  await expect(page.getByText('Chapter 5 of 7')).toBeVisible()
})

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.goto('/learn/notation')
  await expect(page.getByText('The middle slice between L and R. Turns like L')).toBeVisible()
  await page.goto('/learn/corner/op')
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page.getByText('Chapter 2 of 6')).toBeVisible()
  await page.goto('/learn/corner/op/C')
  await expect(page.getByRole('heading', { name: 'Alg for C' })).toBeVisible()
})

test('M2 shows which letters change in the second place of a pair', async ({ page }) => {
  await page.goto('/learn/edge/m2?chapter=tracing')
  await expect(page.getByText('BP GI FV SR EN')).toBeVisible()
  await expect(page.getByText('BP GS FV SR EN')).toBeVisible()
  await expect(page.locator('mark')).toHaveText('S')
  await isAccessible(page)
  await page.goto('/learn/edge/m2?view=algs')
  await expect(setup(page, 'FL')).toHaveText("LFLU' L' U")
  await expect(setup(page, 'UF')).toContainText('Second in a pair: the alg for W')
  await setup(page, 'UF').click()
  await expect(page.getByText('M U2 M U2')).toBeVisible()
  await field(page).fill("U2 M' U2 M")
  await expect(page.getByText(/^This does not solve C/)).toBeVisible()
  await isAccessible(page)

  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Show adjusted letters' }).click()
  await page.goto('/learn/edge/m2?view=algs')
  await expect(setup(page, 'UF')).toContainText('A whole alg, without another M2')
  await expect(page.getByText(/^Second in a pair/)).toHaveCount(0)
  await page.goto('/learn/edge/m2?chapter=tracing')
  await expect(page.getByText('BP GI FV SR EN')).toBeVisible()
  await expect(page.locator('mark')).toHaveCount(0)
})

test('unknown lessons and letters are not found', async ({ page }) => {
  // B is the buffer, 3-style has pairs and no x-center lesson, and the last ones are names that every object has.
  for (const address of ['/learn/edge/op/B', '/learn/edge/3style/CA', '/learn/edge/3style/A', '/learn/xcenter/3style', '/learn/face/op', '/learn/edge/op/toString', '/learn/toString/op']) {
    await page.goto(address)
    await expect(page.getByRole('heading', { name: 'Page not found' }), address).toBeVisible()
  }
  await page.goto('/learn/edge/op?chapter=nothing&view=nothing')
  await expect(page.getByText('Chapter 1 of 7')).toBeVisible()
})

test('Orozco: inserts, special targets, and the second target backwards', async ({ page }) => {
  await page.goto('/learn/corner/orozco?view=algs')
  await expect(page.getByText("Interchange U', between an insert and its undoing")).toBeVisible()
  await expect(setup(page, 'UFL')).toContainText('Special: a whole alg')
  await expect(setup(page, 'UBR')).toContainText('Nothing to do')
  await setup(page, 'RDB').click()
  await expect(page.getByText('Insert, U\', undo the insert, U')).toBeVisible()
  await expect(page.getByText('Second in a pair: backwards')).toBeVisible()
  await expect(page.getByText("U' R D R' U R D' R'")).toBeVisible()
  await field(page).fill("[U', R D R']")
  await expect(page.getByText(/^This does not solve O/)).toBeVisible()
  await field(page).fill("[R D R', U']")
  await expect(page.getByText('Solves O exactly.')).toBeVisible()
  await isAccessible(page)
  await page.goto('/learn/corner/orozco?chapter=parity')
  await expect(page.getByText("D' L2 D M2 D' L2 D")).toBeVisible()
  await isAccessible(page)
})
