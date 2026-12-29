import { expect, test, type Page } from '@playwright/test'

const NONE = { active: { wing: 'none', xcenter: 'none', tcenter: 'none' }, learning: { wing: [], xcenter: [], tcenter: [] } }
const startWith = (page: Page, settings: object = {}, language = 'en') =>
  page.addInitScript(([device, stored]) => {
    if (localStorage.getItem('blind-learner:device')) return
    localStorage.setItem('blind-learner:device', device)
    localStorage.setItem('blind-learner:settings', stored)
  }, [JSON.stringify({ language, theme: 'light', setupDone: true }), JSON.stringify(settings)])

const bigCubes = (page: Page) => page.locator('section', { has: page.getByRole('heading', { name: 'Big cubes (4x4 and 5x5)' }) })
const next = (page: Page) => page.getByRole('link', { name: 'Next', exact: true })
const chapter = (page: Page, name: string) => expect(page.getByRole('heading', { name, level: 2 })).toBeVisible()

test('first in the group of the big cubes, with and without methods for them, and keeps the place', async ({ page }) => {
  await startWith(page, NONE)
  await page.goto('/learn')
  const links = bigCubes(page).getByRole('link')
  await expect(links).toHaveCount(1)
  await page.getByRole('radio', { name: 'All methods' }).check()
  await expect(links).toHaveCount(4)
  await expect(links.first()).toContainText('What changes on a 4x4 and a 5x5')
  await links.first().click()
  await expect(page).toHaveURL('/learn/bigblind')
  await chapter(page, 'What changes')
  await next(page).click()
  await expect(page.getByRole('heading', { name: 'The 4x4', level: 2 })).toBeFocused()
  await page.getByRole('link', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL('/learn')
  await expect(links.first()).toContainText('In progress · 25%')
  await links.first().click()
  await chapter(page, 'The 4x4')
})

test('leads to the lessons, and they lead back to it', async ({ page }) => {
  await startWith(page, NONE)
  for (const [link, address] of [
    ['Lesson: M2 edges', '/learn/edge/m2'],
    ['Lesson: r2 wings', '/learn/wing/r2'],
    ['Lesson: U2 x-centers', '/learn/xcenter/u2'],
    ['Lesson: U2 +-centers', '/learn/tcenter/u2'],
  ]) {
    await page.goto('/learn/bigblind?chapter=start')
    await page.getByRole('link', { name: link }).click()
    await expect(page).toHaveURL(address)
    await next(page).click()
    await page.getByRole('link', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL('/learn/bigblind?chapter=start')
  }
})

test('the algorithms are in the slice style of the user', { tag: '@phone' }, async ({ page }) => {
  await startWith(page, { sliceStyle: '2R' })
  await page.goto('/learn/bigblind?chapter=four')
  await expect(page.getByRole('article')).toContainText("2R2 U2 2R2 Uw2 2R2 Uw2")
  await page.goto('/learn/bigblind?chapter=five')
  await expect(page.getByRole('article')).toContainText('Rw2 F2 U2 2R2 U2 F2 Rw2')
})

for (const language of ['en', 'bg']) {
  test(`offline, on a small phone: ${language}`, async ({ page, context }) => {
    await startWith(page, {}, language)
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/')
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await context.setOffline(true)
    for (const id of ['pieces', 'four', 'five', 'start']) {
      await page.goto(`/learn/bigblind?chapter=${id}`)
      await expect(page.getByRole('main').getByRole('combobox')).toHaveValue(id)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    }
  })
}
