import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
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
  await expect(page.getByRole('heading', { name: 'Algorithm for BF', level: 1 })).toBeFocused()
  await expect(page.getByText("U' R' E R U R' E' R")).toBeVisible()
  const field = page.getByRole('textbox', { name: 'Your algorithm' })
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
  await page.getByRole('navigation', { name: 'Parts of this lesson' }).getByRole('link', { name: 'Algorithms' }).click()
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
  await expect(page.getByRole('heading', { name: 'Algorithm for BF' })).toBeVisible()
})

test('3-style: a comm sheet is checked, previewed and imported, and the set exports as CSV', async ({ page }) => {
  await page.goto('/learn/edge/3style?view=algs')
  await page.getByRole('link', { name: 'Import a comm sheet' }).click()
  await expect(page.getByRole('heading', { name: 'Import comms: 3-style 3x3 edges', level: 1 })).toBeVisible()
  const sheet = page.getByRole('textbox', { name: 'Paste your sheet' })
  const status = page.getByRole('main').getByRole('status')
  // Rows written as the second target.
  const transposed = [
    ['UF', 'A', 'B', 'D'],
    ['A', '-', '[M2 D: [D2, S]]', "[M2 D': [D2, S']]"],
    ['B', '[M2 D: [S, D2]]', '-', '[M2 U: [U2, M]]'],
    ['D', "[M2 D': [S', D2]]", '[M2 U: [M, U2]]', '-'],
  ]
  await sheet.fill(transposed.map((row) => row.join('\t')).join('\n'))
  await expect(status).toContainText('this sheet is probably transposed')
  await expect(page.getByRole('main').getByText('This does not solve AB, or it moves something else.')).toBeVisible()
  await isAccessible(page)
  const transpose = page.getByRole('button', { name: 'Swap first and second target' })
  await transpose.click()
  await expect(transpose).toHaveAttribute('aria-pressed', 'true')
  await expect(status).toContainText('6 algorithms are already the same.')
  await expect(page.getByRole('button', { name: 'Import 0 algorithms' })).toBeDisabled()

  // Emptied, it starts again without the swap.
  await sheet.fill('')
  // A list: one new alg, one that is wrong, and one with a target on the buffer.
  await sheet.fill("AB, M2 D S D2 S' D2 D' M2\nAD: R U R'\nCA, R")
  await expect(status).toContainText('may be for another buffer')
  await expect(page.getByRole('main').getByText('C is on the buffer piece')).toBeVisible()
  await isAccessible(page)
  await page.getByRole('button', { name: 'Import 1 algorithm' }).click()
  const message = page.getByRole('main').getByRole('status').filter({ hasText: /import/i })
  await expect(message).toHaveText('1 algorithm imported, 2 left out')
  await expect(pair(page, 'UB UR')).toContainText('yours')
  await pair(page, 'UB UR').click()
  await expect(page.getByText('Imported from a pasted sheet')).toBeVisible()
  await page.getByRole('link', { name: 'Cancel' }).click()
  await expect(message).toHaveText('1 algorithm imported, 2 left out')

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export as CSV' }).click()])
  expect(download.suggestedFilename()).toBe('3-style-edges.csv')
  const csv = (await readFile(await download.path())).toString('utf8')
  const rows = csv.split('\r\n')
  expect(rows[0]).toBe('\uFEFFUF,A,B,D,E,F,G,H,J,K,L,M,N,O,P,Q,R,S,T,U,V,W,Z')
  expect(rows[1]).toMatch(/^A,,M2 D S D2 S' D2 D' M2,"\[M2 D': \[S', D2\]\]",/)

  // The exported file again, with the app's alg for AB: it replaces the own one, unless that is kept.
  await page.getByRole('link', { name: 'Import a comm sheet' }).click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'comms.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv.replace("M2 D S D2 S' D2 D' M2", '"[M2 D: [S, D2]]"')),
  })
  await expect(status).toContainText('461 algorithms are already the same.')
  await page.getByRole('radio', { name: 'Keep mine' }).check()
  await expect(page.getByRole('button', { name: 'Import 0 algorithms' })).toBeDisabled()
  await page.getByRole('radio', { name: 'Replace all' }).check()
  await isAccessible(page)
  await page.getByRole('button', { name: 'Import 1 algorithm' }).click()
  await expect(pair(page, 'UB UR')).toContainText('[M2 D: [S, D2]]')
  await expect(pair(page, 'UB UR')).not.toContainText('yours')
  await expect(message).toHaveText('1 algorithm imported')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(message).toHaveText('Import undone')
  await expect(pair(page, 'UB UR')).toContainText("M2 D S D2 S' D2 D' M2")
  await expect(pair(page, 'UB UR')).toContainText('yours')
})

test.describe('without the file of the algorithms', () => {
  // Otherwise the service worker answers.
  test.use({ serviceWorkers: 'block' })
  for (const [name, address, there] of [
    ['Learn', '/learn/edge/3style?view=algs', 'Find a pair'],
    ['the drill', '/train/edge/3style/session', 'Show algorithm'],
  ]) {
    test(`${name} says so, and can try again`, async ({ page }) => {
      await page.route(/three-style-edges/, (route) => route.abort())
      await page.goto(address)
      const again = page.getByRole('button', { name: 'Try again' })
      await expect(page.getByText('The algorithms could not be loaded. Check your connection.')).toBeVisible()
      await isAccessible(page)
      await again.click()
      await expect(again).toBeVisible()
      // The button was gone for a moment.
      await expect(page.locator('body')).not.toBeFocused()
      await page.unroute(/three-style-edges/)
      await again.click()
      await expect(page.getByLabel(there).or(page.getByRole('button', { name: there }))).toBeVisible()
      await expect(address.startsWith('/train') ? page.getByRole('button', { name: 'Next' }) : page.getByRole('heading', { level: 1 })).toBeFocused()
    })
  }
})
