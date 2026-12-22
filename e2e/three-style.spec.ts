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
const pair = (page: Page, positions: string) => page.getByRole('main').getByRole('link', { name: positions })
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

test('3-style edges: pairs by first letter, found by typing, with an own alg', async ({ page }) => {
  await page.goto('/learn/edge/3style?view=algs')
  await expect(page.getByText('UF C')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'A', exact: true })).toBeChecked()
  // 22 targets, and no pair with the buffer.
  await expect(page.getByRole('radiogroup', { name: 'First letter' }).getByRole('radio')).toHaveCount(22)
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(21)
  await expect(pair(page, 'UB BU')).toContainText('Flips UF and UB in place')
  await isAccessible(page)

  // A click, not check(): the router changes the address, and the radio follows it a moment later.
  await page.getByRole('radio', { name: 'Z', exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Z', exact: true })).toBeChecked()
  await expect(pair(page, 'DL UB')).toHaveText(/^ZA/)
  await page.getByRole('searchbox', { name: 'Find a pair' }).fill('bf')
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('main').getByRole('status')).toHaveText('1 pair')
  await pair(page, 'UR LF').click()
  await expect(page.getByRole('heading', { name: 'Alg for BF', level: 1 })).toBeFocused()
  await expect(page.getByText("U' R' E R U R' E' R")).toBeVisible()
  const field = page.getByRole('textbox', { name: 'Your alg' })
  await field.fill("[R' E R, U']")
  await expect(page.getByText(/^This does not solve BF/)).toBeVisible()
  await field.fill("U' R' E R U R' E' R")
  await expect(page.getByText('Solves BF exactly.')).toBeVisible()
  await page.getByRole('button', { name: 'Save' }).click()
  // Back at its first letter, and at the same place.
  await expect(page.getByRole('radio', { name: 'B', exact: true })).toBeChecked()
  await expect(pair(page, 'UR LF')).toBeFocused()
  await expect(pair(page, 'UR LF')).toContainText('yours')

  await page.getByRole('searchbox', { name: 'Find a pair' }).fill('CA')
  await expect(page.getByText('No pair starts with CA.')).toBeVisible()
  await page.getByRole('searchbox', { name: 'Find a pair' }).fill('X')
  await expect(page.getByText('No pair starts with X. Type the letters of your scheme.')).toBeVisible()
})

test('3-style corners: the lesson, the twists and the parity alg', async ({ page }) => {
  await page.goto('/learn')
  await page.getByRole('radio', { name: 'All methods' }).check()
  await page.getByRole('link', { name: /^3-style/ }).last().click()
  await expect(page.getByRole('heading', { name: 'How it works', level: 2 })).toBeVisible()
  await expect(page.getByText("[R' D R, U]").first()).toBeVisible()
  await isAccessible(page)
  await page.getByRole('combobox', { name: 'Chapters' }).selectOption({ label: '7. Parity' })
  await expect(page.getByText('GB PR WI S').first()).toBeVisible()
  await page.getByRole('navigation', { name: 'Parts of this lesson' }).getByRole('link', { name: 'Algs' }).click()
  await expect(page.getByRole('radiogroup', { name: 'First letter' })).toBeVisible()
  await expect(page.getByText("R U R' F' R U R' U' R' F R2 U' R' U'")).toBeVisible()
  await page.getByRole('radio', { name: 'D', exact: true }).click()
  await expect(page.getByRole('radio', { name: 'D', exact: true })).toBeChecked()
  await expect(pair(page, 'UFL FUL')).toContainText('Twists UFR and UFL in place')
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(20)
})

test('the algs, which load separately, also work offline', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.goto('/learn/corner/3style?view=algs&first=B')
  await expect(pair(page, 'UBR LDF')).toContainText("[R' D R, U]")
  await page.goto('/learn/edge/3style/BF')
  await expect(page.getByRole('heading', { name: 'Alg for BF' })).toBeVisible()
})
