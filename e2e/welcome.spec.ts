import { expect, test, type Page } from '@playwright/test'

const Z_FOR_X = 'ABCDEFGHIJKLMNOPQRSTUVWZ'
const PAIR = { kind: 'pair', id: 'AB', data: { word: 'abbey' }, updatedAt: 5 }
const LETTERS = { kind: 'setting', id: 'letters', data: Z_FOR_X, updatedAt: 5 }
const backup = (records: object[], schemaVersion = 1) =>
  JSON.stringify({ app: 'blind-learner', schemaVersion, exportedAt: '2026-01-01T00:00:00Z', records })

async function restore(page: Page, text: string) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore a backup' }).click()])
  await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) })
}
const welcome = (page: Page) => page.getByRole('link', { name: 'Get started' })
const home = (page: Page) => page.getByRole('heading', { name: /^Good (morning|afternoon|evening)$/, level: 1 })

test('the back buttons of the app and the phone lead between welcome, login and setup', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL('/welcome')
  const entries = await page.evaluate(() => history.length)

  await welcome(page).click()
  await expect(page.getByRole('heading', { name: 'Your letters' })).toBeFocused()
  await page.goBack()
  await expect(page).toHaveURL('/welcome')
  await welcome(page).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL('/setup')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL('/welcome')

  await page.getByRole('link', { name: 'I have an account' }).click()
  await expect(page).toHaveURL('/login')
  await page.goBack()
  await expect(page).toHaveURL('/welcome')
  await page.getByRole('link', { name: 'I have an account' }).click()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page).toHaveURL('/welcome')
  // "Back" went back, instead of adding pages that the phone's button would lead through again.
  expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(entries + 2)

  await page.getByRole('link', { name: 'I have an account' }).click()
  await page.getByRole('button', { name: 'Continue without an account' }).click()
  await expect(page).toHaveURL('/setup')
  await page.goBack()
  await expect(page).toHaveURL('/login')
  await page.goForward()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page).toHaveURL('/welcome')
})

test('with a finished setup, the welcome page never shows', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/')
  await welcome(page).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Start learning' }).click()
  await expect(home(page)).toBeVisible()
  await page.goto('/welcome')
  await expect(page).toHaveURL('/')
  await expect(home(page)).toBeVisible()
  await page.goto('/login')
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back' })).toHaveCount(0)
})

test('a backup with settings skips the setup and wins over an unfinished one', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/')
  await welcome(page).click()
  await page.getByRole('button', { name: 'Change letters' }).click()
  await page.getByRole('textbox', { name: 'Letter for Speffz A' }).fill('Y')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('radiogroup', { name: '3x3 edges' }).getByRole('radio', { name: 'M2' }).check()
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await restore(page, backup([PAIR, LETTERS]))
  await expect(home(page)).toBeVisible()
  await page.goto('/settings')
  await expect(page.getByRole('link', { name: 'Letter scheme' })).toContainText('Speffz, 1 letter changed')
  await expect(page.getByRole('link', { name: 'Active methods' })).toContainText('3x3 edges: OP')
  await page.goto('/pairs')
  await expect(page.getByText('abbey')).toBeVisible()
})

test('a backup without settings leads to the setup', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/')
  await restore(page, backup([PAIR]))
  await expect(page).toHaveURL('/setup')
  await expect(page.getByText('Backup restored. It has no settings')).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.goto('/pairs')
  await expect(page.getByText('abbey')).toBeVisible()
})

test('a wrong or too new file says so, and changes nothing', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/')
  await restore(page, '{"hello":1}')
  await expect(page.getByRole('alert')).toHaveText('This file is not a Blind Learner backup.')
  await restore(page, backup([PAIR, LETTERS], 2))
  await expect(page.getByRole('alert')).toHaveText('This backup comes from a newer version of the app. Update the app first.')
  await expect(page).toHaveURL('/welcome')
  await page.goto('/pairs')
  await expect(page.getByText('abbey')).toHaveCount(0)
})
