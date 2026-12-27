import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device')) {
      localStorage.setItem('blind-learner:device', '{"language":"en","theme":"dark","setupDone":true}')
      localStorage.setItem('blind-learner:settings', '{"letters":"ABCDEFGHIJKLMNOPQRSTUVWZ"}')
    }
  })
})
const main = (page: Page) => page.getByRole('main')
const back = (page: Page) => page.getByRole('link', { name: 'Back', exact: true })
const next = (page: Page) => page.getByRole('link', { name: 'Next', exact: true })
const guide = (page: Page) => page.getByRole('link', { name: 'How multiblind works' })
/** The page is open, and has stored that the scrambler opens there. */
const mbldIsStored = async (page: Page) => {
  await expect(page).toHaveURL('/scramble/mbld')
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('blind-learner:device')!).scramble?.mbld)).toBe(true)
}
const chapter = (page: Page, name: string) => expect(page.getByRole('heading', { name, level: 2 })).toBeVisible()

test('the last entry in Learn, whatever is being learned, and keeps the place', async ({ page }) => {
  await page.goto('/learn')
  const entry = main(page).getByRole('link').last()
  await expect(entry).toContainText('Multiblind')
  await page.getByRole('radio', { name: 'All methods' }).check()
  await expect(entry).toContainText('Multiblind')
  await entry.click()
  await expect(page).toHaveURL('/learn/multiblind')
  await chapter(page, 'How multiblind works')
  await next(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'The memory palace', level: 2 })).toBeFocused()
  await back(page).click()
  await expect(page).toHaveURL('/learn')
  // Shown once it is stored.
  await expect(entry).toContainText('In progress · 25%')
  await entry.click()
  await chapter(page, 'The memory palace')
})

test('from the MBLD scrambler and back, also after other chapters', async ({ page }) => {
  await page.goto('/scramble/mbld')
  await guide(page).click()
  await chapter(page, 'How multiblind works')
  await next(page).click()
  await chapter(page, 'The memory palace')
  await page.getByLabel('Chapters').selectOption('solving')
  await chapter(page, 'Reviewing and solving')
  await back(page).click()
  await expect(page).toHaveURL('/scramble/mbld')

  await guide(page).click()
  await page.getByLabel('Chapters').selectOption('solving')
  await page.getByRole('link', { name: 'MBLD scrambler' }).click()
  await expect(page).toHaveURL('/scramble/mbld')
  await expect(page.getByRole('heading', { name: 'MBLD', level: 1 })).toBeFocused()
})

test('the way back to a stage of the first solve stays known', async ({ page }) => {
  const toStage = page.getByRole('link', { name: 'Back to practice' })
  await page.goto('/learn/path/corners?chapter=practice&stage=cornersBlind')
  await page.getByRole('link', { name: 'Open the scrambler' }).click()
  await page.getByRole('link', { name: 'MBLD' }).click()
  await guide(page).click()
  await next(page).click()
  await chapter(page, 'The memory palace')
  await back(page).click()
  await mbldIsStored(page)
  await back(page).click()
  await expect(toStage).toBeVisible()

  // Also with the link at the end of the guide.
  await page.getByRole('link', { name: 'MBLD' }).click()
  await guide(page).click()
  await page.getByLabel('Chapters').selectOption('solving')
  await page.getByRole('link', { name: 'MBLD scrambler' }).click()
  await mbldIsStored(page)
  await back(page).click()
  await toStage.click()
  await expect(page).toHaveURL('/learn/path/corners?chapter=practice&stage=cornersBlind')
})

for (const language of ['en', 'bg']) {
  test(`offline, on a small phone: ${language}`, async ({ page, context }) => {
    await page.addInitScript((value) => localStorage.setItem('blind-learner:device', value), JSON.stringify({ language, theme: 'light', setupDone: true }))
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/')
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await context.setOffline(true)
    for (const id of ['rules', 'palace', 'cubes', 'solving']) {
      await page.goto(`/learn/multiblind?chapter=${id}`)
      await expect(main(page).getByRole('combobox')).toHaveValue(id)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      if (id === 'rules') {
        const link = page.locator('a[href^="https://www.worldcubeassociation.org/"]').first()
        await expect(link).toHaveAccessibleName(language === 'en' ? /\(opens another website\)$/ : /\(отваря друг сайт\)$/)
      }
      if (id === 'cubes') await expect(page.locator('dl')).toContainText('LNlionPIpizza')
    }
  })
}
