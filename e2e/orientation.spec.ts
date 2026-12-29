import { expect, test, type Page } from '@playwright/test'

const start = (page: Page, device: object = {}) =>
  page.addInitScript((value) => {
    if (!localStorage.getItem('blind-learner:device')) localStorage.setItem('blind-learner:device', value)
  }, JSON.stringify({ language: 'en', theme: 'dark', setupDone: true, ...device }))

const link = (page: Page, name = 'I hold it differently') => page.getByRole('link', { name })
const choose = async (page: Page, group: string, colour: string) => {
  await page.getByRole('radiogroup', { name: group }).getByRole('radio', { name: colour }).check()
}
/** The colours of the middle stickers of the first cube, seen from the front: U, F and R. */
const centers = (page: Page) =>
  page.locator('svg:has([data-place])').first().evaluate((cube) => ['4', '22', '31'].map((place) => /fill-sticker-(\w+)/.exec(cube.querySelector(`[data-place="${place}"] > *`)!.getAttribute('class')!)![1]))

test('the scrambler says how to hold the cube for every event, and follows the setting at once', async ({ page }) => {
  await start(page)
  await page.goto('/scramble')
  const hold = (top: string, front: string) => page.getByText(`Hold the cube with ${top} on top and ${front} in front.`)
  for (const name of ['4BLD', '5BLD', '3x3 corners', '3x3 edges', '3BLD']) {
    await page.getByRole('radio', { name }).check()
    await expect(hold('white', 'green')).toBeVisible()
  }
  await link(page).click()
  await expect(page.getByRole('heading', { name: 'Reference orientation', level: 1 })).toBeFocused()
  await choose(page, 'Top', 'Yellow')
  await choose(page, 'Front', 'Blue')
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page).toHaveURL('/scramble')
  await expect(hold('yellow', 'blue')).toBeVisible()

  await page.getByRole('link', { name: 'MBLD' }).click()
  await expect(hold('yellow', 'blue')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy all' })).toBeEnabled({ timeout: 25_000 })
  const scrambles = page.getByRole('main').getByRole('listitem')
  const before = await scrambles.first().innerText()
  await page.getByRole('button', { name: 'New set' }).click()
  await expect(scrambles.first()).not.toHaveText(before)
  await expect(page.getByRole('button', { name: 'Copy all' })).toBeEnabled({ timeout: 25_000 })
  await page.getByRole('link', { name: 'Previous scrambles' }).click()
  await expect(page).toHaveURL('/scramble/history')
  await expect(hold('yellow', 'blue')).toBeVisible()
  await link(page).click()
  await expect(page).toHaveURL('/settings/orientation')
  await page.goBack()
  await expect(page).toHaveURL('/scramble/history')
})

test('from the Letters page to the setting and back, in the new colours', async ({ page }) => {
  await start(page)
  for (const path of ['/learn/letters?type=corner', '/learn/path/letters']) {
    await page.goto(path)
    await expect(page.getByText(/^The standard scheme/)).toContainText(/with \w+ on top and \w+ in front/)
    await link(page).click()
    await choose(page, 'Top', 'Red')
    await choose(page, 'Front', 'White')
    await page.getByRole('link', { name: 'Back' }).click()
    await expect(page).toHaveURL(path)
    await expect(page.getByText(/^The standard scheme/)).toContainText('with red on top and white in front')
    await expect(page.getByText(path.includes('corner') ? 'C on the red sticker, M on the green sticker, J on the white sticker.' : 'C on the red sticker, I on the white sticker.')).toBeVisible()
  }
  // An example solve names them too, and green is on the right.
  await page.goto('/learn/path/solves/1')
  await expect(page.getByText('Hold the cube with red on top and white in front. Do the scramble and compare.')).toBeVisible()
  expect(await centers(page)).toEqual(['red', 'white', 'green'])
})

test('from the first setup, the setting has no navigation and leads back', async ({ page }) => {
  await start(page, { setupDone: false })
  await page.goto('/setup')
  await page.getByRole('link', { name: 'See the letters on the cube' }).click()
  await link(page).click()
  await expect(page).toHaveURL('/settings/orientation')
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page).toHaveURL('/learn/letters')
  await expect(page.getByRole('navigation')).toHaveCount(0)
})

test('in Bulgarian, with the right preposition', { tag: '@phone' }, async ({ page }) => {
  await start(page, { language: 'bg' })
  await page.goto('/settings/orientation')
  await choose(page, 'Горе', 'Синьо')
  await choose(page, 'Отпред', 'Оранжево')
  await page.goto('/scramble')
  await expect(page.getByText('Дръж куба със синьо отгоре и оранжево отпред.')).toBeVisible()
  await expect(link(page, 'Държа го по друг начин')).toBeVisible()
  await page.goto('/learn/xcenter/u2?chapter=tracing')
  await expect(page.getByText(/^При синьото са само/)).toBeVisible()
  await page.goto('/learn/xcenter/u2?chapter=breaks')
  await expect(page.getByText(/\. Синьото парче отива там/)).toBeVisible()
})
