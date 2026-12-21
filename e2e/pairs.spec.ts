import { readFile } from 'node:fs/promises'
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
const cell = (page: Page, name: string) => page.getByRole('link', { name: new RegExp(`^${name.replace(': ', ' ?: ?')}$`) })
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

test('fill, find, edit and clear a pair', async ({ page, isMobile }) => {
  await page.goto('/pairs')
  await expect(page.getByText('0 / 552')).toBeVisible()
  await expect(page.getByRole('link', { name: /^[A-Z]{2} ?: ?empty$/ })).toHaveCount(576)
  await page.getByRole('navigation', { name: 'Go to a letter' }).getByRole('button', { name: 'T' }).click()
  await expect(cell(page, 'TA: empty')).toBeInViewport()
  await cell(page, 'TZ: empty').click()
  await expect(page).toHaveURL('/pairs/TZ')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Enter a word first.')).toBeVisible()
  await expect(page.getByLabel('Word', { exact: true })).toBeFocused()
  await page.getByLabel('Word', { exact: true }).fill('  topaz ')
  await page.getByLabel(/^Note/).fill('a yellow stone')
  await page.keyboard.press('Tab')
  await page.getByRole('button', { name: 'Save' }).click()
  // The list is still at the same place.
  await expect(cell(page, 'TZ: topaz')).toBeInViewport()
  if (isMobile) await expect(cell(page, 'TZ: topaz')).toBeFocused()
  await expect(page.getByText('1 / 552')).toBeVisible()

  await page.reload()
  await page.getByRole('searchbox').fill('topa')
  await expect(page.getByText('1 pair found')).toBeVisible()
  await cell(page, 'TZ: topaz').click()
  await expect(page.getByLabel(/^Note/)).toHaveValue('a yellow stone')
  if (isMobile) {
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(cell(page, 'TZ: topaz')).toBeFocused()
    await cell(page, 'TZ: topaz').click()
  }
  await page.getByRole('button', { name: 'Clear pair' }).click()
  await isAccessible(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Clear pair' }).click()
  await expect(page.getByText('0 pairs found')).toBeVisible()
  await page.getByRole('searchbox').fill('')
  await expect(page.getByText('0 / 552')).toBeVisible()
})

test('warns before unsaved changes are lost, and about a word that is used twice', async ({ page }) => {
  await page.goto('/pairs/CT')
  await page.getByLabel('Word', { exact: true }).fill('cat')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(cell(page, 'CT: cat')).toBeVisible()
  await cell(page, 'CA: empty').click()
  await expect(page.getByRole('heading', { name: 'CA', exact: true })).toBeVisible()
  await page.getByLabel('Word', { exact: true }).fill('Cat')
  await expect(page.getByText('Also used by CT')).toBeVisible()
  await page.goBack()
  const dialog = page.getByRole('dialog', { name: 'Discard your changes?' })
  await dialog.getByRole('button', { name: 'Keep editing' }).click()
  await expect(page.getByLabel('Word', { exact: true })).toHaveValue('Cat')
  await page.goBack()
  await dialog.getByRole('button', { name: 'Discard' }).click()
  await expect(cell(page, 'CA: empty')).toBeVisible()
})

test('import with a preview, then export', async ({ page }) => {
  await page.goto('/pairs/import')
  await page.getByLabel(/Paste your list/).fill('AB abbey\nBK, book, heavy')
  await page.getByRole('button', { name: 'Import 2 pairs' }).click()
  await expect(cell(page, 'BK: book')).toBeVisible()

  await page.getByRole('link', { name: 'Import' }).click()
  await page.getByLabel(/Paste your list/).fill('AB abbot\nBK book\nAX axe\nAC acid')
  await expect(page.getByText('You use Z instead of X')).toBeVisible()
  await expect(page.getByText('1 pair is already the same.')).toBeVisible()
  await isAccessible(page)
  await page.getByRole('switch', { name: 'Overwrite changed pairs' }).click()
  await expect(page.getByRole('button', { name: 'Import 1 pair' })).toBeVisible()
  await page.getByRole('radio', { name: 'Speffz' }).check()
  await page.getByRole('button', { name: 'Import 2 pairs' }).click()
  await expect(cell(page, 'AZ: axe')).toBeVisible()
  await expect(cell(page, 'AB: abbey')).toBeVisible()

  await page.getByRole('link', { name: 'Import' }).click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download my pairs as CSV' }).click(),
  ])
  expect(await readFile(await file.path(), 'utf8')).toBe('\uFEFFpair,word,note\r\nAB,abbey,\r\nAC,acid,\r\nAZ,axe,\r\nBK,book,heavy\r\n')
})

test('says that it saved where it can be seen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones go back to the list')
  await page.setViewportSize({ width: 1366, height: 650 })
  await page.goto('/pairs/BK')
  await page.getByLabel('Word', { exact: true }).fill('book')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved.')).toBeInViewport({ ratio: 1 })
})

test('keeps unsaved text when the screen gets wider or narrower', async ({ page }) => {
  await page.goto('/pairs/BK')
  const word = page.getByLabel('Word', { exact: true })
  await word.fill('book')
  for (const width of [1400, 800, 1400]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(page.locator('#pair-BK')).toHaveCount(width > 1280 ? 1 : 0)
    await expect(word).toHaveValue('book')
  }
})

test('filling pairs one after another on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'wide screens keep the list')
  await page.goto('/')
  await page.goto('/pairs')
  await page.getByRole('button', { name: 'Only empty' }).click()
  await cell(page, 'TB: empty').click()
  await page.getByLabel('Word', { exact: true }).fill('tuba')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(cell(page, 'TC: empty')).toBeFocused()
  await expect(cell(page, 'TC: empty')).toBeInViewport()
  await cell(page, 'TC: empty').click()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(cell(page, 'TC: empty')).toBeInViewport()
  // Back does not open the editor again after saving.
  await cell(page, 'TC: empty').click()
  await page.getByLabel('Word', { exact: true }).fill('taco')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(cell(page, 'TD: empty')).toBeFocused()
  await page.goBack()
  await expect(page).toHaveURL('/pairs')
})

test('says when the browser blocks the storage', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
  })
  await page.goto('/pairs')
  await expect(page.getByRole('alert')).toContainText('does not let the app use its storage')
})
