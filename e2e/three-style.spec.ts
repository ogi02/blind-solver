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

test('the written-out line joins turns of the same layer, on the page of a pair and in the drill', async ({ page }) => {
  await page.goto('/learn/corner/3style/BE')
  const main = page.getByRole('main')
  await expect(main.getByText("[R: [U, R D R']]").first()).toBeVisible()
  await expect(main.getByText("R U R D R' U' R D' R2", { exact: true })).toBeVisible()
  await page.goto('/train/corner/3style/session?first=B&second=E')
  await expect(page.getByText('BE', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Show', exact: false }).first().click()
  await expect(page.getByText("[R: [U, R D R']]").first()).toBeVisible()
  await expect(page.getByText("R U R D R' U' R D' R2", { exact: true })).toBeVisible()
})

test('3-style edges: pairs by first letter, found by typing, with an own alg', async ({ page }) => {
  await page.goto('/learn/edge/3style?view=algs')
  await expect(page.getByText('UF C')).toHaveCount(0)
  await page.getByRole('button', { name: 'Buffer, parity, import and export' }).click()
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
  // Back at what was typed.
  await expect(page.getByRole('searchbox', { name: 'Find a pair' })).toHaveValue('BF')
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
  await expect(pair(page, 'UR LF')).toBeFocused()
  await expect(pair(page, 'UR LF')).toContainText('yours')
  // Without it, at its first letter.
  await page.getByRole('searchbox', { name: 'Find a pair' }).fill('')
  await expect(page.getByRole('radio', { name: 'B', exact: true })).toBeChecked()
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
  await page.getByRole('button', { name: 'Buffer, parity, import and export' }).click()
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
  await page.getByRole('button', { name: 'Buffer, parity, import and export' }).click()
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

  await page.getByRole('button', { name: 'Buffer, parity, import and export' }).click()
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

const field = (page: Page) => page.getByRole('searchbox', { name: 'Find a pair' })
const status = (page: Page) => page.getByRole('main').getByRole('status')

test('the typed pair stays, however it was left, and the focus is on it', async ({ page }) => {
  await page.goto('/learn')
  await page.goto('/learn/edge/3style?view=algs')
  await field(page).pressSequentially('bf')
  await expect(page).toHaveURL(/pair=BF/)
  const isBack = async () => {
    await expect(field(page)).toHaveValue(/^bf$/i)
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
    await expect(pair(page, 'UR LF')).toBeFocused()
  }
  const open = async () => {
    await pair(page, 'UR LF').click()
    await expect(page.getByRole('heading', { name: 'Algorithm for BF', level: 1 })).toBeFocused()
  }
  await open()
  await page.getByRole('link', { name: 'Back', exact: true }).click()
  await isBack()
  await open()
  await page.getByRole('link', { name: 'Cancel' }).click()
  await isBack()
  await open()
  await page.goBack()
  await isBack()
  await open()
  await page.reload()
  await page.goBack()
  await isBack()
  await page.reload()
  await isBack()
  // Also when the address was opened, which leaves nothing in the history but itself.
  await page.goto('/learn/edge/3style?view=algs&pair=BF')
  await isBack()
  await open()
  await page.goBack()
  await isBack()
  // One letter: the pair that was opened.
  await field(page).fill('D')
  await expect(page).toHaveURL(/pair=D(&|$)/)
  await pair(page, 'UL BU').click()
  await expect(page.getByRole('heading', { name: 'Algorithm for DQ', level: 1 })).toBeFocused()
  await page.goBack()
  await expect(field(page)).toHaveValue('D')
  await expect(pair(page, 'UL BU')).toBeFocused()
  // The tab starts again.
  await page.getByRole('link', { name: 'Algorithms', exact: true }).click()
  await expect(field(page)).toHaveValue('')
})

test('typing adds nothing to the history', async ({ page }) => {
  await page.goto('/learn/multiblind')
  await page.goto('/learn/corner/3style?view=algs')
  await field(page).pressSequentially('bf')
  await expect(page).toHaveURL(/pair=BF/)
  await page.goBack()
  await expect(page).toHaveURL('/learn/multiblind')
})

for (const [language, label, more, buffer, double, unknown] of [
  ['en', 'Find a pair', 'Buffer, parity, import and export', 'No algorithm for JB: J is on the buffer piece UFR, so it is never a target.', 'No algorithm for BB: a pair has two different letters.', 'Type the letters of your scheme.'],
  ['bg', 'Намери двойка', 'Buffer, parity, импорт и експорт', 'Няма алгоритъм за JB: J е на buffer парчето UFR и затова никога не е цел.', 'Няма алгоритъм за BB: двойката е от две различни букви.', 'Пиши буквите от своята схема.'],
]) {
  test(`a typed pair is answered above the keyboard of a phone: ${language}`, async ({ page }) => {
    await page.addInitScript((lang) => localStorage.setItem('blind-learner:device', JSON.stringify({ language: lang, theme: 'dark', setupDone: true })), language)
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/learn/corner/3style?view=algs')
    const input = page.getByRole('searchbox', { name: label })
    const row = page.getByRole('button', { name: more })
    const bottom = async (locator: ReturnType<typeof status>) => {
      const box = (await locator.boundingBox())!
      return box.y + box.height
    }
    const chips = page.getByRole('main').getByRole('radiogroup')
    expect(await bottom(input)).toBeLessThan(await bottom(chips))
    expect(await bottom(chips)).toBeLessThan(await bottom(row))
    expect(await bottom(row)).toBeLessThan(await bottom(page.getByRole('main').getByRole('listitem').first()))
    await expect(row).toHaveAttribute('aria-expanded', 'false')

    await input.fill('BF')
    const result = page.getByRole('main').getByRole('listitem')
    await expect(result).toHaveCount(1)
    expect(await bottom(result)).toBeLessThanOrEqual(340)
    expect(await bottom(result)).toBeLessThan(await bottom(row))
    for (const [typed, message] of [['J', buffer.replace('JB', 'J')], ['JB', buffer], ['JJ', buffer.replace('JB', 'JJ')], ['BB', double], ['X', unknown], ['JX', unknown], ['Б', unknown], ['5', unknown]]) {
      await input.fill(typed)
      await expect(status(page)).toHaveText(message)
      await expect(result).toHaveCount(0)
      expect(await bottom(status(page))).toBeLessThanOrEqual(340)
    }
    await isAccessible(page)
  })
}

test('the letters are those of a changed scheme', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('blind-learner:settings', '{"letters":"ZWVUTSRQPONMLKJIHGFEDCBA"}'))
  await page.goto('/learn/corner/3style?view=algs')
  // B and F of Speffz.
  await field(page).fill('ws')
  await expect(pair(page, 'UBR LUF')).toHaveText(/^WS/)
  // O is J of Speffz.
  await field(page).fill('OW')
  await expect(status(page)).toHaveText('No algorithm for OW: O is on the buffer piece UFR, so it is never a target.')
  await field(page).fill('J')
  await expect(status(page)).toHaveText('20 pairs')
  await field(page).fill('X')
  await expect(status(page)).toHaveText('Type the letters of your scheme.')
})

test('the message after an import is directly above the row and the list, and below the result of a typed pair', async ({ page }) => {
  await page.goto('/learn/edge/3style/import')
  await page.getByRole('textbox', { name: 'Paste your sheet' }).fill("AB, M2 D S D2 S' D2 D' M2")
  await page.getByRole('button', { name: 'Import 1 algorithm' }).click()
  const undo = page.getByRole('button', { name: 'Undo' })
  const top = async (locator: ReturnType<typeof status>) => (await locator.boundingBox())!.y
  await expect(undo).toBeInViewport()
  expect(await top(page.getByRole('radio', { name: 'Z', exact: true }))).toBeLessThan(await top(undo))
  expect(await top(undo)).toBeLessThan(await top(pair(page, 'UB UR')))
  await field(page).fill('AB')
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
  expect(await top(undo)).toBeGreaterThan(await top(pair(page, 'UB UR')))
})

test('the last chapter leads to the scramble with both memos, and the header still to where the lesson was opened', async ({ page }) => {
  for (const lesson of ['edge/m2', 'corner/orozco', 'corner/3style', 'edge/3style']) {
    await page.goto(`/learn/${lesson}?chapter=solve`)
    await page.getByRole('main').getByRole('link', { name: 'Parity', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Parity', level: 2 })).toBeFocused()
    await expect(page.getByRole('main').getByText('Scramble', { exact: true }).first()).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(`/learn/${lesson}?chapter=solve`)
  }
  await page.goto('/learn/bigblind')
  const chapters = page.getByRole('combobox', { name: 'Chapters' })
  const toLesson = page.getByRole('link', { name: 'Lesson: M2 edges' })
  for (let index = 0; !(await toLesson.count()); index++) await chapters.selectOption({ index })
  const opened = page.url()
  await toLesson.click()
  await expect(page.getByRole('heading', { name: 'M2: 3x3 edges', level: 1 })).toBeFocused()
  await chapters.selectOption({ label: '8. A whole solve' })
  await page.getByRole('main').getByRole('link', { name: 'Parity', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Parity', level: 2 })).toBeFocused()
  await page.getByRole('link', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(opened)
})

test('the field takes a pasted pair with a space, and never more than two letters', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/learn/edge/3style?view=algs')
  const result = page.getByRole('main').getByRole('listitem')
  const paste = async (text: string) => {
    await page.evaluate((copied) => navigator.clipboard.writeText(copied), text)
    await field(page).press('ControlOrMeta+a')
    await field(page).press('ControlOrMeta+v')
  }
  for (const text of ['B F', ' B F ', 'BF']) {
    await field(page).fill('')
    await paste(text)
    await expect(field(page)).toHaveValue('BF')
    await expect(result).toHaveCount(1)
    await expect(page).toHaveURL(/pair=BF/)
  }
  // A third letter, a space, and the first letter again.
  await field(page).press('End')
  await field(page).pressSequentially('g ')
  await expect(field(page)).toHaveValue('BF')
  await expect(pair(page, 'UR LF')).toBeVisible()
  await field(page).press('Backspace')
  await expect(field(page)).toHaveValue('B')
  await expect(result).toHaveCount(21)
  await paste('Я Б Г')
  await expect(field(page)).toHaveValue('ЯБ')
  await expect(status(page)).toHaveText('Type the letters of your scheme.')

  // Letters that are composed, as by the keyboard of an Android phone.
  await field(page).fill('')
  const client = await context.newCDPSession(page)
  for (const text of ['b', 'bf']) await client.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
  await expect(field(page)).toHaveValue('bf')
  await expect(result).toHaveCount(1)
  await client.send('Input.insertText', { text: 'bf' })
  await expect(field(page)).toHaveValue('bf')
  await client.send('Input.imeSetComposition', { text: 'g', selectionStart: 1, selectionEnd: 1 })
  await client.send('Input.insertText', { text: 'g' })
  await expect(field(page)).toHaveValue('bf')
  await expect(result).toHaveCount(1)
})
