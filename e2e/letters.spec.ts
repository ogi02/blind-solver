import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const start = (page: Page, device: object, settings?: object) =>
  page.addInitScript(
    ([device, settings]) => {
      if (localStorage.getItem('blind-learner:device')) return
      localStorage.setItem('blind-learner:device', device)
      if (settings) localStorage.setItem('blind-learner:settings', settings)
    },
    [JSON.stringify({ language: 'en', theme: 'dark', ...device }), settings && JSON.stringify(settings)] as const,
  )
const cell = (page: Page, letter: string) => page.getByRole('textbox', { name: new RegExp(`^Letter for Speffz ${letter}(, changed)?$`) })
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const Z_FOR_X = 'ABCDEFGHIJKLMNOPQRSTUVWZ'

test('the first setup starts with Speffz, and any letter can be changed', async ({ page, isMobile }) => {
  await start(page, { setupDone: false })
  await page.goto('/setup')
  await expect(page.getByText('Speffz', { exact: true })).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expect(cell(page, 'X')).toBeHidden()
  await page.getByRole('button', { name: 'Change letters' }).click()
  await expect(page.getByRole('button', { name: 'Change letters' })).toHaveAttribute('aria-expanded', 'true')
  if (isMobile) {
    await cell(page, 'X').click()
    await expect(page.getByRole('group', { name: 'Letter pad' })).toBeVisible()
    await page.getByRole('group', { name: 'Letter pad' }).getByRole('button', { name: 'Z', exact: true }).click()
  } else {
    await cell(page, 'X').fill('Z')
  }
  await expect(cell(page, 'X')).toHaveValue('Z')
  await expect(page.getByRole('textbox', { name: 'Letter for Speffz X, changed' })).toBeVisible()
  await expect(page.getByText('Speffz, 1 letter changed')).toBeVisible()
  await isAccessible(page)
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Speffz, 1 letter changed')).toBeVisible()
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.goto('/settings')
  await expect(page.getByRole('link', { name: 'Letter scheme' })).toContainText('Speffz, 1 letter changed')
})

test('the phone has its own letter pad; a used letter swaps and says so', async ({ page, isMobile }) => {
  await start(page, { setupDone: true, theme: 'light' })
  await page.goto('/settings/letters')
  const pad = page.getByRole('group', { name: 'Letter pad' })
  await cell(page, 'A').click()
  if (!isMobile) {
    // On a computer, the keyboard works as usual.
    await expect(pad).toBeHidden()
    await page.keyboard.type('c')
  } else {
    await expect(cell(page, 'A')).toHaveAttribute('inputmode', 'none')
    await expect(pad.getByRole('button', { name: 'Y', exact: true })).toBeVisible()
    await expect(pad.getByRole('button', { name: 'A, used by Speffz A' })).toHaveAttribute('aria-pressed', 'true')
    // Keys are big enough to tap.
    expect((await pad.getByRole('button', { name: 'Y', exact: true }).boundingBox())!.width).toBeGreaterThanOrEqual(44)
    await pad.getByRole('button', { name: 'C, used by Speffz C' }).click()
  }
  await expect(cell(page, 'A')).toHaveValue('C')
  await expect(cell(page, 'C')).toHaveValue('A')
  await expect(page.getByText('Speffz C changed too, to A.')).toBeVisible()
  await expect(page.getByRole('heading', { name: '2 letters differ from Speffz' })).toBeVisible()
  if (isMobile) await expect(pad).toBeVisible()
  await isAccessible(page)

  // Resetting one letter can change a second one.
  await page.getByRole('button', { name: 'Reset Speffz C, now A' }).click()
  await expect(page.getByText('Speffz A changed too, to A.')).toBeVisible()
  await expect(cell(page, 'A')).toHaveValue('A')
  await expect(page.getByRole('heading', { name: /differ from Speffz/ })).toBeHidden()
  // The button is gone, so the focus goes to the text above the grid.
  await expect(page.getByText(/^Each face lists its positions/)).toBeFocused()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(cell(page, 'A')).toHaveValue('C')
  if (isMobile) {
    await cell(page, 'A').click()
    await pad.getByRole('button', { name: 'Done' }).click()
    await expect(pad).toBeHidden()
    await expect(cell(page, 'A')).toBeFocused()
  }

  // Nothing would be hidden, so one tap is enough.
  await page.getByRole('button', { name: 'Reset all to Speffz' }).click()
  await expect(page.getByText('All letters are Speffz again.')).toBeVisible()
  await expect(page.getByText(/^Each face lists its positions/)).toBeFocused()
  // The message leaves the back button free.
  const message = (await page.getByText('All letters are Speffz again.').boundingBox())!
  const back = (await page.getByRole('link', { name: 'Back' }).boundingBox())!
  expect(message.y).toBeGreaterThanOrEqual(back.y + back.height)
  await expect(cell(page, 'A')).toHaveValue('A')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(cell(page, 'C')).toHaveValue('A')
})

test('warns when filled-in words are hidden, and they come back', async ({ page }) => {
  await start(page, { setupDone: true }, { letters: Z_FOR_X })
  await page.goto('/pairs/AZ')
  await page.getByLabel('Word', { exact: true }).fill('azure')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('link', { name: /^AZ ?: ?azure$/ })).toBeVisible()

  await page.goto('/settings/letters')
  await expect(page.getByRole('heading', { name: '1 letter differs from Speffz' })).toBeVisible()
  await cell(page, 'X').fill('Y')
  await expect(page.getByText('1 filled-in word is hidden now.')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(cell(page, 'X')).toHaveValue('Z')

  await page.getByRole('button', { name: 'Reset all to Speffz' }).click()
  const dialog = page.getByRole('dialog', { name: 'Reset all letters to Speffz?' })
  await expect(dialog).toContainText('1 filled-in word will be hidden.')
  await isAccessible(page)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(cell(page, 'X')).toHaveValue('Z')
  await page.getByRole('button', { name: 'Reset all to Speffz' }).click()
  await dialog.getByRole('button', { name: 'Reset' }).click()
  await expect(page.getByText('All letters are Speffz again. 1 filled-in word is hidden now.')).toBeVisible()
  await expect(cell(page, 'X')).toHaveValue('X')

  await page.goto('/pairs')
  await expect(page.getByText('0 / 552')).toBeVisible()
  await page.goto('/settings/letters')
  await cell(page, 'X').fill('Z')
  await page.goto('/pairs')
  await expect(page.getByText('1 / 552')).toBeVisible()
  await expect(page.getByRole('link', { name: /^AZ ?: ?azure$/ })).toBeVisible()
})

test('the letters page leads back to the setup, without navigation', async ({ page }) => {
  await start(page, { setupDone: false }, { letters: Z_FOR_X })
  await page.goto('/setup')
  await page.getByRole('link', { name: 'See the letters on the cube' }).click()
  await expect(page.getByText('X → Z')).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await isAccessible(page)
  for (const back of ['header', 'phone']) {
    if (back === 'phone') await page.goBack()
    else await page.getByRole('link', { name: 'Back' }).click()
    await expect(page).toHaveURL('/setup')
    await expect(page.getByText('Speffz, 1 letter changed')).toBeVisible()
    await page.getByRole('link', { name: 'See the letters on the cube' }).click()
    await expect(page).toHaveURL('/learn/letters')
  }
})

test('"Change letters" on the letters page opens the grid in the setup, or Settings', async ({ page }) => {
  await start(page, { setupDone: false })
  await page.goto('/setup')
  await expect(cell(page, 'X')).toBeHidden()
  await page.getByRole('link', { name: 'See the letters on the cube' }).click()
  await page.getByRole('link', { name: 'Change letters' }).click()
  await expect(page).toHaveURL('/setup')
  await expect(page.getByRole('heading', { name: 'Your letters' })).toBeInViewport()
  await expect(cell(page, 'X')).toBeVisible()

  await page.goto('/settings/letters')
  await page.getByRole('link', { name: 'See the letters on the cube' }).click()
  await expect(page.getByRole('navigation')).toHaveCount(1)
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page).toHaveURL('/settings/letters')
  await page.goto('/learn/letters')
  await page.getByRole('link', { name: 'Change letters' }).click()
  await expect(page).toHaveURL('/settings/letters')
})

for (const language of ['en', 'bg']) {
  for (const path of ['/settings/letters', '/setup']) {
    test(`the letter being changed stays in view above the pad: ${path}, ${language}`, async ({ page, isMobile }) => {
      test.skip(!isMobile, 'Only touch screens have the pad.')
      await page.setViewportSize({ width: 360, height: 640 })
      await start(page, { setupDone: path !== '/setup', language })
      await page.goto(path)
      if (path === '/setup') await page.getByRole('button', { expanded: false }).click()
      const cells = page.locator('fieldset input')
      await expect(cells).toHaveCount(24)
      const pad = page.locator('[role=group]').filter({ has: page.locator('button[aria-pressed]') })
      const inView = async (index: number, name: string) => {
        const [cell, keys] = [(await cells.nth(index).boundingBox())!, (await pad.boundingBox())!]
        expect(cell.y, name).toBeGreaterThanOrEqual(0)
        expect(cell.y + cell.height, name).toBeLessThanOrEqual(keys.y)
        // Nor is the message at the top over it.
        const isFree = await cells.nth(index).evaluate((element) => {
          const { left, top, width, height } = element.getBoundingClientRect()
          return [2, height - 2].every((y) => element.parentElement!.contains(document.elementFromPoint(left + width / 2, top + y)))
        })
        expect(isFree, name).toBe(true)
      }
      for (let index = 0; index < 24; index++) {
        await cells.nth(index).tap()
        await inView(index, `${index}, tapped`)
        // Swaps with a letter of another face, and says so.
        await pad.locator('[aria-pressed=false]').nth((index + 9) % 25).tap()
        await inView(index, `${index}, changed`)
        // Every other time from a closed pad.
        if (index % 2) await pad.getByRole('button').first().tap()
      }
    })
  }
}
