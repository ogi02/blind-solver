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
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Enter a word first.')).toBeVisible()
  await expect(page.getByLabel('Word', { exact: true })).toBeFocused()
  await page.getByLabel('Word', { exact: true }).fill('  topaz ')
  await page.getByLabel(/^Note/).fill('a yellow stone')
  await page.keyboard.press('Tab')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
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
  await page.getByRole('button', { name: 'Save', exact: true }).click()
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

  await page.getByRole('link', { name: 'Import / export' }).click()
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

  await page.getByRole('link', { name: 'Import / export' }).click()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download my pairs as CSV' }).click(),
  ])
  expect(await readFile(await file.path(), 'utf8')).toBe('\uFEFFpair,word,note\r\nAB,abbey,\r\nAC,acid,\r\nAZ,axe,\r\nBK,book,heavy\r\n')
})

const message = (page: Page) => page.getByRole('main').getByRole('status').filter({ hasText: /import|undone/i })

test('import a grid, and take it back', async ({ page, isMobile }) => {
  await page.goto('/pairs/import')
  await expect(page.getByRole('heading', { name: 'Import and export pairs', level: 1 })).toBeVisible()
  const field = page.getByLabel('Paste your list or grid')
  await field.fill('AB, abbot, mine\nAC acid')
  await page.getByRole('button', { name: 'Import 2 pairs' }).click()
  await expect(message(page)).toHaveText('2 pairs imported')

  await page.getByRole('link', { name: 'Import / export' }).click()
  await field.fill('My words\n\tA\tB\tX\nA\taardvark\tabbey\tax\nB\tbait\t-\tbox')
  await expect(page.getByText('Recognised as a grid. Row A, column B: abbey is AB')).toBeVisible()
  await expect(page.getByText('Column X, 2 words: You use Z instead of X')).toBeVisible()
  await isAccessible(page)
  await page.getByRole('button', { name: 'Swap first and second letter' }).click()
  await expect(page.getByText('Row A, column B: abbey is BA')).toBeVisible()
  await page.getByRole('button', { name: 'Swap first and second letter' }).click()
  await page.getByRole('button', { name: 'Import 3 pairs' }).click()
  await expect(message(page)).toHaveText('3 pairs imported, 2 left out')
  await isAccessible(page)

  // Still there after a pair was opened. That pair is changed, so it stays.
  await cell(page, 'BA: bait').click()
  await page.getByLabel('Word', { exact: true }).fill('bacon')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(cell(page, 'BA: bacon')).toBeVisible()
  await expect(message(page)).toHaveText('3 pairs imported, 2 left out')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(message(page)).toHaveText('Import undone')
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Letter pairs', level: 1 })).toBeFocused()
  await expect(cell(page, 'AB: abbot')).toBeVisible()
  await expect(cell(page, 'AA: empty')).toBeVisible()
  await expect(cell(page, 'BA: bacon')).toBeVisible()
  await page.getByRole('button', { name: 'Dismiss' }).click()
  await expect(message(page)).toHaveCount(0)
  await cell(page, 'AB: abbot').click()
  await expect(page.getByLabel(/^Note/)).toHaveValue('mine')
  if (isMobile) await expect(message(page)).toHaveCount(0)
})

test('says when undoing fails, and can try again', async ({ page }) => {
  await page.goto('/pairs/import')
  await page.getByLabel(/Paste your list/).fill('AB abbey')
  await page.getByRole('button', { name: 'Import 1 pair' }).click()
  await expect(message(page)).toHaveText('1 pair imported')
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    Object.assign(window, { repair: () => Object.assign(IDBObjectStore.prototype, { put }) })
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('main').getByRole('status').filter({ hasText: 'This could not be undone. Try again.' })).toHaveCount(1)
  await expect(cell(page, 'AB: abbey')).toBeVisible()
  await page.evaluate(() => (window as unknown as { repair: () => void }).repair())
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(message(page)).toHaveText('Import undone')
  await expect(cell(page, 'AB: empty')).toBeVisible()
})

for (const [name, address, link, label, list, same] of [
  ['pairs', '/pairs', 'Import / export', /Paste your list/, 'AB abbey', ''],
  ['algorithms', '/learn/edge/3style?view=algs', 'Import a comm sheet', 'Paste your sheet', 'AB, R U', 'AB, [M2 D: [S, D2]]'],
] as const) {
  test(`asks before a list of ${name} that is not imported is lost`, async ({ page }) => {
    await page.goto(address)
    if (name === 'algorithms') await page.getByRole('button', { name: 'Buffer, parity, import and export' }).click()
    await page.getByRole('link', { name: link }).click()
    const field = page.getByLabel(label)
    const dialog = page.getByRole('dialog', { name: 'Discard your changes?' })
    await field.fill(list)
    const ways = [
      () => page.getByRole('link', { name: 'Back' }).click(),
      () => page.goBack(),
      () => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Train' }).click(),
    ]
    for (const leave of ways) {
      await leave()
      await expect(dialog).toContainText('This list is not imported yet.')
      await dialog.getByRole('button', { name: 'Keep editing' }).click()
      await expect(field).toHaveValue(list)
    }
    // The browser asks on a reload.
    let asked = ''
    page.once('dialog', (question) => {
      asked = question.type()
      void question.accept()
    })
    await page.reload()
    expect(asked).toBe('beforeunload')
    await expect(field).toHaveValue('')
    // Not with an empty field, or when everything is the same.
    await field.fill(same)
    if (same) await expect(page.getByText('1 algorithm is already the same.')).toBeVisible()
    await ways[2]()
    await expect(page).toHaveURL('/train')
  })
}

test('says that it saved where it can be seen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones go back to the list')
  await page.setViewportSize({ width: 1366, height: 650 })
  await page.goto('/pairs/BK')
  await page.getByLabel('Word', { exact: true }).fill('book')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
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
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(cell(page, 'TC: empty')).toBeFocused()
  await expect(cell(page, 'TC: empty')).toBeInViewport()
  await cell(page, 'TC: empty').click()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(cell(page, 'TC: empty')).toBeInViewport()
  // Back does not open the editor again after saving.
  await cell(page, 'TC: empty').click()
  await page.getByLabel('Word', { exact: true }).fill('taco')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(cell(page, 'TD: empty')).toBeFocused()
  // Nor is there an entry for every pair (#134).
  await page.goBack()
  await expect(page).toHaveURL('/')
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

test.describe('several words in a row', () => {
  const word = (page: Page) => page.getByLabel('Word', { exact: true })
  const named = (page: Page, pair: string) => page.getByRole('textbox', { name: `${[...pair].join(' ')}: Word`, exact: true })
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
  const said = (page: Page) => page.getByRole('region', { name: 'Edit pair' }).getByRole('status').first()
  /** Taps right after a button appears are ignored, so wait like a person would. */
  const settle = (page: Page) => page.waitForTimeout(350)
  /** Without the list, which takes long to check. */
  const isEditorAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).include('section:has(form)').analyze()).violations).toEqual([])
  const breakStorage = (page: Page) =>
    page.evaluate(() => {
      const put = IDBObjectStore.prototype.put
      Object.assign(window, { repair: () => Object.assign(IDBObjectStore.prototype, { put }) })
      IDBObjectStore.prototype.put = () => {
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
  const repairStorage = (page: Page) => page.evaluate(() => (window as unknown as { repair: () => void }).repair())

  test('saves with the button and with Enter, skips, and goes back to the list', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pairs' }).click()
    await cell(page, 'AU: empty').click()
    await expect(named(page, 'AU')).toBeFocused()
    await expect(button(page, 'Skip')).toBeVisible()
    await isEditorAccessible(page)
    await page.keyboard.type('aurora')
    await settle(page)
    await button(page, 'Save and next').click()
    await expect(page).toHaveURL('/pairs/AV')
    await expect(named(page, 'AV')).toBeFocused()
    await expect(said(page)).toHaveText('AU saved.')
    await isEditorAccessible(page)
    await page.keyboard.type('avocado')
    await page.keyboard.press('Enter')
    await expect(named(page, 'AW')).toBeFocused()
    await expect(said(page)).toHaveText('AV saved.')
    // Skipped, with the key and with the button.
    await page.keyboard.press('Enter')
    await expect(named(page, 'AZ')).toBeFocused()
    await expect(said(page)).toBeEmpty()
    await settle(page)
    await button(page, 'Skip').click()
    // Without the double.
    await expect(named(page, 'BA')).toBeFocused()
    await page.goBack()
    await expect(page).toHaveURL('/pairs')
    await expect(cell(page, 'AU: aurora')).toBeVisible()
    await expect(cell(page, 'AV: avocado')).toBeVisible()
    await expect(cell(page, 'AW: empty')).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL('/')
  })

  test('the message goes by itself', async ({ page }) => {
    await page.goto('/pairs/AB')
    await expect(word(page)).toBeFocused()
    await page.keyboard.type('abbey')
    await page.keyboard.press('Enter')
    await expect(said(page)).toHaveText('AB saved.')
    await expect(said(page)).toBeEmpty()
  })

  test('starts again from the beginning, and has only "Save" when no other pair is empty', async ({ page }) => {
    const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWZ']
    const all = letters.flatMap((a) => letters.filter((b) => b !== a).map((b) => a + b))
    await page.goto('/pairs/import')
    await page.getByLabel(/Paste your list/).fill(all.filter((pair) => !['BC', 'ZA'].includes(pair)).map((pair) => `${pair} word`).join('\n'))
    await button(page, 'Import 550 pairs').click()
    await expect(page.getByText('550 / 552')).toBeVisible()
    // Neither the search nor "Only empty" matters.
    await page.getByRole('searchbox').fill('ZA')
    await cell(page, 'ZA: empty').click()
    await word(page).fill('zebra')
    await page.keyboard.press('Enter')
    await expect(named(page, 'BC')).toBeFocused()
    await expect(button(page, 'Skip')).toHaveCount(0)
    await expect(button(page, 'Save')).toBeVisible()
    await word(page).fill('beacon')
    await expect(button(page, 'Save and next')).toHaveCount(0)
    await page.keyboard.press('Enter')
    if (page.viewportSize()!.width < 1280) await expect(page).toHaveURL('/pairs')
    else await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  })

  test('a pair with a word opens without the cursor in it, and only with "Save"', async ({ page }) => {
    await page.goto('/pairs/import')
    await page.getByLabel(/Paste your list/).fill('AB abbey')
    await button(page, 'Import 1 pair').click()
    await cell(page, 'AB: abbey').click()
    await expect(word(page)).toHaveValue('abbey')
    await expect(word(page)).not.toBeFocused()
    await expect(button(page, 'Save')).toBeVisible()
    await word(page).fill('')
    await expect(button(page, 'Skip')).toHaveCount(0)
    await expect(button(page, 'Save and next')).toHaveCount(0)
  })

  test('stays on the pair when it has no word or cannot be saved', async ({ page }) => {
    await page.goto('/pairs/AB')
    await expect(word(page)).toBeFocused()
    await page.getByLabel(/^Note/).fill('something')
    await settle(page)
    await button(page, 'Save and next').click()
    await expect(page.getByText('Enter a word first.')).toBeVisible()
    await expect(word(page)).toBeFocused()
    await page.keyboard.type('abbey')
    await breakStorage(page)
    await page.keyboard.press('Enter')
    await expect(page.getByText('This could not be saved. Try again.')).toBeInViewport()
    await expect(page).toHaveURL('/pairs/AB')
    await expect(word(page)).toHaveValue('abbey')
    await repairStorage(page)
    await page.keyboard.press('Enter')
    await expect(named(page, 'AC')).toBeFocused()
    // Nothing is lost by leaving now, so nothing asks.
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Train' }).click()
    await expect(page).toHaveURL('/train')
  })

  test('a held Enter and a double tap save and skip once', async ({ page }) => {
    await page.goto('/pairs/AB')
    await expect(word(page)).toBeFocused()
    await page.keyboard.type('abbey')
    await page.keyboard.down('Enter')
    for (let i = 0; i < 20; i++) {
      await page.keyboard.down('Enter')
      await page.waitForTimeout(20)
    }
    await page.keyboard.up('Enter')
    await expect(named(page, 'AC')).toBeFocused()
    await page.keyboard.type('acid')
    await settle(page)
    const box = (await button(page, 'Save and next').boundingBox())!
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 30 })
    await expect(named(page, 'AD')).toBeFocused()
    await settle(page)
    await expect(page).toHaveURL('/pairs/AD')
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 30 })
    await expect(named(page, 'AE')).toBeFocused()
    await settle(page)
    await expect(page).toHaveURL('/pairs/AE')
  })

  test('on a wide screen the list marks the new pair, and moves only if it has to', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones do not show the list')
    await page.setViewportSize({ width: 1366, height: 700 })
    await page.goto('/pairs')
    const marked = page.locator('[id^="pair-"][aria-current=true]')
    const top = () => page.evaluate(() => Math.round(window.scrollY))
    await cell(page, 'AB: empty').click()
    await expect(named(page, 'AB')).toBeFocused()
    await word(page).fill('abbey')
    await page.keyboard.press('Enter')
    await expect(marked).toHaveAttribute('id', 'pair-AC')
    expect(await top()).toBe(0)
    // Out of view, further down and above the search.
    await page.evaluate(() => window.scrollTo(0, 3000))
    await word(page).fill('acid')
    await page.keyboard.press('Enter')
    await expect(marked).toHaveAttribute('id', 'pair-AD')
    await expect(marked).toBeInViewport({ ratio: 1 })
    const search = (await page.getByRole('navigation', { name: 'Go to a letter' }).boundingBox())!
    expect((await marked.boundingBox())!.y).toBeGreaterThanOrEqual(search.y + search.height)
    await page.evaluate(() => window.scrollTo(0, 0))
    await cell(page, 'BZ: empty').click()
    await expect(named(page, 'BZ')).toBeFocused()
    const before = await top()
    await page.keyboard.press('Enter')
    await expect(marked).toHaveAttribute('id', 'pair-CA')
    await expect(marked).toBeInViewport({ ratio: 1 })
    await expect(word(page)).toBeFocused()
    expect(await top()).toBeGreaterThanOrEqual(before)
    // "Save" stays on the pair, which has a word now.
    await word(page).fill('cat')
    await button(page, 'Save').click()
    await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
    await expect(marked).toHaveAttribute('id', 'pair-CA')
    await expect(button(page, 'Save and next')).toHaveCount(0)
    await button(page, 'Clear pair').click()
    await page.getByRole('dialog').getByRole('button', { name: 'Clear pair' }).click()
    await expect(button(page, 'Skip')).toBeVisible()
  })
})
