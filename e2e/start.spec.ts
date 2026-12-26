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
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
const card = (page: Page, text: string | RegExp) => page.getByRole('main').getByRole('link', { name: text })
const stage = (page: Page, name: string) => page.getByRole('button', { name, exact: false })
const tick = (page: Page) => page.getByRole('button', { name: "I've done it" })
const scrambler = (page: Page) => page.getByRole('link', { name: 'Open the scrambler' })
const back = (page: Page) => page.getByRole('link', { name: 'Back', exact: true })
const home = (page: Page) => expect(page.getByRole('heading', { name: /^Good /, level: 1 })).toBeVisible()

test('the card on Home leads through the guide, and can be closed for good', async ({ page }) => {
  await page.goto('/')
  await card(page, 'New to blind solving? Start here').click()
  await expect(page).toHaveURL('/learn/start')
  await expect(page.getByText('Chapter 1 of 5')).toBeVisible()
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Remembering the memo', level: 2 })).toBeFocused()

  await page.goto('/')
  await card(page, 'Continue: Remembering the memo').click()
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Your first blind solve', level: 2 })).toBeVisible()
  await page.goto('/')
  await expect(card(page, /Stage 1: Edges, eyes open/)).toContainText('0 of 5 done')
  // In Learn it is the first entry, and opens where the reader stopped.
  await page.goto('/learn')
  const entry = page.getByRole('main').getByRole('link').first()
  await expect(entry).toContainText('Start hereIn progress · 40%')
  await entry.click()
  await expect(page.getByText('Chapter 3 of 5')).toBeVisible()

  await page.goto('/')
  await page.getByRole('button', { name: /^Close for good/ }).click()
  await expect(card(page, /Stage 1/)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.reload()
  await home(page)
  await expect(page.getByRole('link', { name: 'Add words' })).toBeVisible()
  await expect(card(page, /Stage 1/)).toHaveCount(0)
})

test('the stages: scrambler and back, tick and undo', async ({ page }) => {
  await page.goto('/learn/start?chapter=first')
  await expect(stage(page, 'Edges, eyes open')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('0 of 5 done')).toBeVisible()
  await scrambler(page).click()
  await expect(page.getByRole('radio', { name: '3x3 edges' })).toBeChecked()
  // Also after a look at the earlier scrambles.
  await page.getByRole('link', { name: 'Previous scrambles' }).click()
  await page.getByRole('link', { name: 'Back', exact: true }).click()
  await page.getByRole('link', { name: 'Back to stage 1' }).click()
  await expect(page).toHaveURL('/learn/start?chapter=first')

  await tick(page).click()
  await expect(stage(page, 'Edges, blindfolded')).toBeFocused()
  await expect(stage(page, 'Edges, blindfolded')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('1 of 5 done')).toBeVisible()

  // Any other stage, and back to exactly that one.
  await stage(page, 'Corners').click()
  await expect(tick(page)).toHaveCount(1)
  await scrambler(page).click()
  await expect(page.getByRole('radio', { name: '3x3 corners' })).toBeChecked()
  await page.getByRole('link', { name: 'Back to stage 3' }).click()
  await expect(stage(page, 'Corners')).toHaveAttribute('aria-expanded', 'true')

  await stage(page, 'Edges, eyes open').click()
  await page.getByRole('button', { name: 'Not done yet' }).click()
  await expect(page.getByText('0 of 5 done')).toBeVisible()
  await expect(tick(page)).toBeFocused()
  for (let done = 1; done <= 5; done++) {
    await tick(page).click()
    if (done < 5) await expect(page.getByText(`${done} of 5 done`)).toBeVisible()
  }
  await expect(page.getByText('All five stages done.')).toBeVisible()
  await expect(tick(page)).toHaveCount(0)
  await page.goto('/')
  await home(page)
  await expect(page.getByRole('link', { name: 'Add words' })).toBeVisible()
  await expect(card(page, /Stage/)).toHaveCount(0)
  await page.goto('/learn/start?chapter=first&stage=whole')
  await scrambler(page).click()
  await expect(page.getByRole('radio', { name: '3BLD' })).toBeChecked()
})

test('MBLD between the scrambler and the way back to the stage', async ({ page }) => {
  await page.goto('/learn/start?chapter=first&stage=corners')
  await scrambler(page).click()
  const toStage = page.getByRole('link', { name: 'Back to stage 3' })
  await expect(toStage).toBeVisible()
  await page.getByRole('link', { name: 'MBLD' }).click()
  await expect(page).toHaveURL('/scramble/mbld')
  await back(page).click()
  await toStage.click()
  await expect(page).toHaveURL('/learn/start?chapter=first&stage=corners')
  await expect(stage(page, 'Corners')).toHaveAttribute('aria-expanded', 'true')

  // With the browser's back button the scrambler opens MBLD again, and still knows the stage.
  await scrambler(page).click()
  await page.getByRole('link', { name: 'MBLD' }).click()
  // The address changes first. The focus comes after the page has stored that MBLD is open.
  await expect(page.getByRole('heading', { name: 'MBLD' })).toBeFocused()
  await page.goBack()
  await expect(page).toHaveURL('/scramble/mbld')
  await back(page).click()
  await expect(toStage).toBeVisible()
})

test('a lesson opened from the guide leads back to it, also after other chapters and algs', async ({ page }) => {
  await page.goto('/learn/start?chapter=first&stage=whole')
  const lesson = page.getByRole('link', { name: 'Lesson: a whole solve' })
  const atStage = async () => {
    await expect(page).toHaveURL('/learn/start?chapter=first&stage=whole')
    await expect(stage(page, 'A whole solve, eyes open')).toHaveAttribute('aria-expanded', 'true')
  }
  await lesson.click()
  await expect(page).toHaveURL('/learn/edge/op?chapter=solve')
  await back(page).click()
  await atStage()

  await lesson.click()
  await page.getByRole('link', { name: 'Previous', exact: true }).click()
  await expect(page).not.toHaveURL(/chapter=solve/)
  await page.getByLabel('Chapters').selectOption({ index: 0 })
  await page.getByRole('link', { name: 'Letters', exact: true }).click()
  await back(page).click()
  await page.getByRole('link', { name: 'Algorithms', exact: true }).click()
  await page.locator('#case-D').click()
  await expect(page).toHaveURL(/edge\/op\/D/)
  await back(page).click()
  await expect(page.locator('#case-D')).toBeFocused()
  await back(page).click()
  await atStage()

  // Not opened from the guide: to Learn, as always.
  await page.goto('/learn')
  await page.goto('/learn/edge/op?chapter=solve')
  await back(page).click()
  await expect(page).toHaveURL('/learn')
})

test('words of the user, and none for changed letters', async ({ page }) => {
  await page.goto('/pairs/IV')
  await page.getByLabel('Word', { exact: true }).fill('ivory')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('link', { name: /^IV ?: ?ivory$/ })).toBeVisible()
  await page.goto('/learn/start?chapter=memo')
  const words = page.locator('dl').first()
  await expect(words).toContainText('IVivoryyour word')
  // Z instead of X.
  await expect(words).toContainText('ZLMake your own word')
  await expect(words).toContainText('JQjack and queen')
  await expect(page.locator('dl').nth(1)).toContainText('ZQMake your own sound or word')
})

test('when a solve fails: pictures and causes, with the keyboard, offline, on a small phone', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.goto('/learn/start?chapter=fails')
  const pictures = page.getByRole('main').getByRole('button')
  await expect(pictures).toHaveCount(8)
  const twist = page.getByRole('button', { name: 'Two corners twisted in place' })
  await twist.focus()
  await page.keyboard.press('Enter')
  const details = page.getByRole('region', { name: 'Two corners twisted in place' })
  await expect(details).toContainText('such as M instead of J')
  await expect(details.getByRole('img', { name: 'An example. The wrong pieces are UBR, UFR.' })).toBeVisible()
  // Below its own row, over the whole width.
  const [button, text] = [(await twist.boundingBox())!, (await details.boundingBox())!]
  expect(text.y).toBeGreaterThanOrEqual(button.y + button.height)
  expect(text.width).toBeGreaterThan(300)
  expect(await fits(page)).toBe(true)
  await isAccessible(page)
  await page.keyboard.press('Enter')
  await expect(details).toHaveCount(0)
})
