import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device'))
      localStorage.setItem('blind-learner:device', '{"language":"en","theme":"dark","setupDone":true}')
  })
})

const card = (page: Page) => page.getByTestId('card')
/** Taps right after a button appears are ignored, so wait like a person would. */
const settle = (page: Page) => page.waitForTimeout(350)
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const SCRAMBLE = /^([UDLRFBM]w?[2']? ?)+$/

test('spaced repetition: a setup scramble, reveal, grade and undo', async ({ page }) => {
  await page.goto('/train')
  await expect(page.getByRole('heading', { name: 'Alg trainer', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: /OP · 3x3 edges.*22 cases/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Specials · OP · 3x3 edges.*Parity/ })).toBeVisible()
  await isAccessible(page)
  await page.getByRole('link', { name: /^OP · 3x3 edges/ }).click()
  await expect(page).toHaveURL('/train/edge/op')
  await expect(page.getByText('Not practised yet').first()).toBeVisible()
  await isAccessible(page)
  await page.getByRole('link', { name: 'Start: 0 due, 20 new' }).click()

  await expect(card(page)).toContainText('A')
  await expect(card(page)).not.toContainText('Lw2')
  await expect(button(page, 'Show alg')).toBeFocused()
  const setup = page.locator('section', { hasText: 'Setup scramble' }).locator('p')
  await expect(setup).toHaveText(SCRAMBLE, { timeout: 30_000 })
  await isAccessible(page)
  await settle(page)
  await card(page).click()
  await expect(card(page)).toContainText("Lw2 D' L2")
  await expect(card(page)).toContainText('Setup, T-perm, undo the setup')
  await expect(button(page, /^Good/)).toContainText('10m')
  await isAccessible(page)
  await page.keyboard.press('4')

  // The next new case; undo brings back A.
  await expect(card(page)).toContainText('C')
  await button(page, 'Undo last grade').click()
  await expect(card(page)).toContainText('A')
  await page.keyboard.press('Enter')
  await page.keyboard.press('3')
  await expect(card(page)).toContainText('C')
  await page.getByRole('link', { name: 'End session' }).click()
  await expect(page).toHaveURL('/train/edge/op')
  await expect(page.getByRole('link', { name: /^A Seen/ })).toContainText('Seen 1× · 100% success')
})

test('drill with filters, Again brings the case back, and the missed cases become a list', async ({ page }) => {
  await page.goto('/train/edge/op')
  // The address changes first, then the control: a click, not check().
  await page.getByRole('radio', { name: 'Drill' }).click()
  await expect(page.getByRole('radio', { name: 'Drill' })).toBeChecked()
  await expect(page).toHaveURL(/mode=drill/)
  await page.getByLabel('First letter').selectOption('L')
  await page.getByRole('link', { name: 'Drill 1 case' }).click()

  await expect(card(page)).toContainText('L')
  await settle(page)
  await card(page).click()
  await expect(card(page)).toContainText("L'")
  await page.keyboard.press('1')
  await expect(card(page)).toContainText('L')
  await expect(card(page)).toContainText('Seen 1× · 0% success')
  await page.keyboard.press('Enter')
  await page.keyboard.press('2')
  await expect(page.getByRole('heading', { name: 'Drill finished' })).toBeFocused()
  await isAccessible(page)

  await page.getByRole('link', { name: 'Save the missed cases as a list' }).click()
  await expect(page.getByLabel('Cases')).toHaveValue('L')
  await page.getByLabel('Name').fill('Mix-ups')
  await page.getByLabel('Cases').fill('L X Q2')
  await expect(page.getByText('Not in this set: Q2')).toBeVisible()
  await expect(button(page, 'Save list')).toBeDisabled()
  await page.getByLabel('Cases').fill('L X')
  await isAccessible(page)
  await button(page, 'Save list').click()
  await expect(page).toHaveURL(/\/train\/edge\/op\?list=/)
  await expect(page.getByLabel('List')).toHaveValue(/.+/)
  await expect(page.getByRole('heading', { name: '2 cases' })).toBeVisible()

  // Weak: the last grade was Hard.
  await page.getByRole('switch', { name: 'Weak only' }).click()
  await expect(page.getByRole('heading', { name: '1 case' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^L Seen/ })).toContainText('Seen 2× · 50% success')
  await expect(page.getByRole('link', { name: 'Start: 0 due, 1 new' })).toBeVisible()

  // Drilling did not schedule anything: the trainer still has 22 new cases.
  await page.goto('/train')
  await expect(page.getByRole('link', { name: /^OP · 3x3 edges/ })).toContainText('1 weak')
  await expect(page.getByRole('link', { name: /^OP · 3x3 edges/ })).toContainText('20 to do')
})

test('specials: parity, and a 3-style set with flips', async ({ page }) => {
  await page.goto('/train/edge/3style/specials?mode=drill')
  await expect(page.getByRole('heading', { name: 'Specials · 3-style · 3x3 edges', level: 1 })).toBeVisible()
  await page.getByRole('link', { name: 'Drill 23 cases' }).click()
  await expect(card(page)).toBeVisible()
  await settle(page)
  await card(page).click()
  await expect(page.getByRole('button', { name: /^Easy/ })).toBeVisible()
  await isAccessible(page)
})
