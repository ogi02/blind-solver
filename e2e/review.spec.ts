import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const NOON = new Date(2026, 2, 10, 12)

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOON })
  await page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device'))
      localStorage.setItem('blind-learner:device', '{"language":"en","theme":"dark","setupDone":true}')
  })
})

async function addWords(page: Page, list: string) {
  await page.goto('/pairs/import')
  await page.getByLabel(/Paste your list/).fill(list)
  await page.getByRole('button', { name: /^Import \d+ pairs?$/ }).click()
  await expect(page).toHaveURL('/pairs')
}
const card = (page: Page) => page.getByTestId('card')
/** Taps right after a button appears are ignored, so wait like a person would. */
const settle = (page: Page) => page.waitForTimeout(350)
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const nextNoon = (page: Page, days: number) => page.clock.setSystemTime(new Date(2026, 2, 10 + days, 12))

test('an import says how many flashcards start over, and undoing it brings their progress back', async ({ page }) => {
  await addWords(page, 'AB, abbey\nAC acid')
  await page.goto('/review')
  await settle(page)
  await button(page, 'Show word').click()
  await settle(page)
  await button(page, /^Easy/).click()
  await expect(card(page)).toContainText('AC')
  await page.getByRole('link', { name: 'End session' }).click()
  await expect(page.getByText('1 card learned')).toBeVisible()

  await page.goto('/pairs/import')
  await page.getByLabel(/Paste your list/).fill('AB abbot\nAC acorn')
  await expect(page.getByText('1 flashcard starts over')).toBeVisible()
  await page.getByRole('switch', { name: 'Overwrite changed pairs' }).click()
  await expect(page.getByText('1 flashcard starts over')).toHaveCount(0)
  await page.getByRole('switch', { name: 'Overwrite changed pairs' }).click()
  await page.getByRole('button', { name: 'Import 2 pairs' }).click()
  const nav = page.getByRole('navigation', { name: 'Main' })
  await nav.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByText('0 cards learned')).toBeVisible()
  await nav.getByRole('link', { name: 'Pairs' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await nav.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByText('1 card learned')).toBeVisible()
})

test('learn new cards, undo a grade, and come back on another day', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Good afternoon' })).toBeVisible()
  await page.getByRole('link', { name: 'Add words' }).click()
  await expect(page).toHaveURL('/pairs')
  await addWords(page, 'AB, abbey, a big one\nAC acid')
  await page.goto('/')
  await page.getByRole('link', { name: 'Start review' }).click()

  await expect(card(page)).toContainText('AB')
  await expect(card(page)).not.toContainText('abbey')
  await expect(page.getByText('1 of 2')).toBeVisible()
  await expect(button(page, 'Show word')).toBeFocused()
  await isAccessible(page)
  await settle(page)
  await card(page).click()
  await expect(card(page)).toContainText('abbey')
  await expect(card(page)).toContainText('a big one')
  await expect(button(page, /^Again/)).toContainText('1m')
  await expect(button(page, /^Good/)).toContainText('10m')
  await isAccessible(page)
  await settle(page)
  await button(page, /^Easy/).click()

  // AC: with the keyboard only.
  await expect(card(page)).toContainText('AC')
  await page.keyboard.press('Enter')
  await expect(card(page)).toContainText('acid')
  await page.keyboard.press('4')
  await expect(page.getByRole('heading', { name: 'Done for today' })).toBeFocused()
  await isAccessible(page)
  await button(page, 'Undo last grade').click()
  await expect(card(page)).toContainText('AC')
  await page.keyboard.press('Enter')
  await page.keyboard.press('1')
  // Nothing else is left, but its minute is not over.
  await expect(page.getByRole('heading', { name: 'Done for now' })).toBeFocused()
  await page.clock.fastForward('01:00')
  await button(page, 'Continue').click()
  await expect(card(page)).toContainText('AC')
  await expect(page.getByText('2 of 2')).toBeVisible()
  await page.keyboard.press('Enter')
  await page.keyboard.press('4')
  await expect(page.getByRole('heading', { name: 'Done for today' })).toBeVisible()

  // All of it is saved. Home shows what is in the database, so wait for that before leaving the page.
  await page.getByRole('link', { name: 'Back to Home' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByText('2 cards learned')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Done for today')).toBeVisible()
  await expect(page.getByText('2 cards learned')).toBeVisible()
  await page.goto('/pairs/AB')
  await expect(page.getByText(/^Flashcard: reviewed 1 time · next in \d+ days$/)).toBeVisible()
  await page.getByLabel('Word', { exact: true }).fill('abbot')
  await expect(page.getByText('starts over')).toBeVisible()
  await page.getByLabel('Word', { exact: true }).fill('Abbey')
  await expect(page.getByText('starts over')).toHaveCount(0)

  await nextNoon(page, 60)
  await page.goto('/review')
  await expect(page.getByText('1 of 2')).toBeVisible()
})

test('the limit of new cards, and swiping', async ({ page }) => {
  await addWords(page, 'AB abbey\nAC acid\nAD adder')
  await page.goto('/settings/cards')
  await page.getByLabel('New cards a day').fill('1')
  await page.getByRole('switch', { name: 'Also ask from word to pair' }).click()
  await page.goto('/review')
  await expect(page.getByText('1 of 1')).toBeVisible()
  await settle(page)
  await button(page, 'Show word').click()

  const swipe = (to: number) =>
    card(page).evaluate((element, x) => {
      // There is no real finger to capture.
      element.setPointerCapture = () => {}
      const send = (type: string, clientX: number) =>
        element.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, pointerType: 'touch', clientX }))
      send('pointerdown', 200)
      send('pointermove', x)
      return new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          send('pointerup', x)
          resolve()
        })
      })
    }, to)
  // Too short.
  await swipe(230)
  await expect(button(page, /^Good/)).toBeVisible()
  await swipe(350)
  await expect(page.getByText(/^Next card in (10|9) min$/)).toBeVisible()
  await page.clock.fastForward('10:00')
  await button(page, 'Continue').click()
  await expect(button(page, 'Show word')).toBeVisible()
  await settle(page)
  await button(page, 'Show word').click()
  await swipe(350)
  await expect(page.getByRole('heading', { name: 'Done for today' })).toBeVisible()
  await expect(page.getByText('Next: tomorrow, 1 card')).toBeVisible()

  // The next day asks for the pair of yesterday's word.
  await nextNoon(page, 1)
  await page.goto('/review')
  await expect(card(page)).toContainText('abbey')
  await settle(page)
  await button(page, 'Show pair').click()
  await expect(card(page)).toContainText('AB')
})

test('drill with typed answers does not change the schedule', async ({ page }) => {
  await addWords(page, 'AB abbey\nBK black knight\nCA abbey')
  await page.goto('/')
  await page.getByRole('link', { name: 'Drill' }).click()
  await page.getByLabel('First letter').selectOption('B')
  await page.getByRole('switch', { name: 'Type the answer' }).click()
  await page.getByRole('link', { name: 'Start with 1 card' }).click()
  const input = page.getByRole('textbox', { name: 'B K: Word' })
  await expect(input).toBeFocused()
  await input.fill('book')
  await page.keyboard.press('Enter')
  await expect(page.getByText('You typed: book')).toBeVisible()
  await expect(card(page)).toContainText('black knight')
  await isAccessible(page)
  await page.keyboard.press('Enter')
  await input.fill(' Black  KNIGHT ')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Right!')).toBeVisible()
  await settle(page)
  await button(page, 'Next').click()
  await expect(page.getByRole('heading', { name: 'Drill finished' })).toBeVisible()
  await expect(page.getByText('0%')).toBeVisible()
  await isAccessible(page)

  // Every pair with the word is right.
  await page.goto('/drill/cards?asks=pair&typing=1&first=A')
  await page.getByRole('textbox', { name: 'abbey: Pair' }).fill('ca')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Right!')).toBeVisible()

  await page.goto('/')
  await expect(page.getByText('0 cards learned')).toBeVisible()
  await page.goto('/drill?weak=1')
  await expect(page.getByText('No cards match.')).toBeVisible()
})

test('a double tap grades nothing', async ({ page }) => {
  await addWords(page, 'AB abbey')
  await page.goto('/review')
  await settle(page)
  const box = (await button(page, 'Show word').boundingBox())!
  await page.mouse.dblclick(box.x + box.width * 0.6, box.y + box.height / 2)
  await expect(button(page, /^Good/)).toBeVisible()
  await expect(button(page, 'Undo last grade')).toHaveCount(0)
})

test('the finished screen continues the next day', async ({ page }) => {
  await addWords(page, 'AB abbey')
  await page.goto('/review')
  await expect(button(page, 'Show word')).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('4')
  await expect(page.getByRole('heading', { name: 'Done for today' })).toBeVisible()
  await nextNoon(page, 30)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByText('1 card ready')).toBeVisible()
  await button(page, 'Continue').click()
  await expect(card(page)).toContainText('AB')
  await expect(button(page, 'Show word')).toBeVisible()
})

test('a card graded in another tab is not asked again', async ({ page, context }) => {
  await addWords(page, 'AB abbey\nAC acid')
  await page.goto('/review')
  await expect(card(page)).toContainText('AB')
  const other = await context.newPage()
  await other.goto('/review')
  await expect(button(other, 'Show word')).toBeFocused()
  await other.keyboard.press('Enter')
  await other.keyboard.press('4')
  await expect(card(other)).toContainText('AC')
  await expect(card(page)).toContainText('AC')
})

test('done for now: the countdown, Undo, Home and Continue', async ({ page }) => {
  await addWords(page, 'AB abbey\nAC acid')
  await page.goto('/review')
  for (const [pair, grade] of [['AB', '1'], ['AC', '3']]) {
    await expect(card(page)).toContainText(pair)
    await page.keyboard.press('Enter')
    await page.keyboard.press(grade)
  }
  await expect(page.getByRole('heading', { name: 'Done for now' })).toBeFocused()
  await expect(page.getByText(/^Next card in (1 min|\d\d s), both in 10 min$/)).toBeVisible()
  await expect(button(page, 'Continue')).toHaveCount(0)
  await expect(page.getByText('Weak cards')).toHaveCount(0)
  await isAccessible(page)

  await button(page, 'Undo last grade').click()
  await expect(card(page)).toContainText('AC')
  await page.keyboard.press('Enter')
  await page.keyboard.press('3')
  await expect(page.getByRole('heading', { name: 'Done for now' })).toBeVisible()

  await page.getByRole('link', { name: 'Back to Home' }).click()
  await expect(page.getByText('Done for now')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Start review' })).toHaveCount(0)
  await page.clock.fastForward('01:00')
  await expect(page.getByText(/^1 more in (9|8) min$/)).toBeVisible()
  await isAccessible(page)
  // With a card that is ready, the session starts at once.
  await page.getByRole('link', { name: 'Start review' }).click()
  await expect(card(page)).toContainText('AB')
  await page.keyboard.press('Enter')
  await page.keyboard.press('4')
  await expect(page.getByText(/^Next card in (9|8) min$/)).toBeVisible()
  await page.clock.fastForward('09:00')
  await expect(button(page, 'Continue')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'The next card is ready.' })).toHaveCount(1)
  await isAccessible(page)
  await page.getByRole('link', { name: 'Drill' }).click()
  await expect(page.getByRole('link', { name: 'Start with 2 cards' })).toBeVisible()
})

test('a card that waits because of another tab is replaced, but not while its answer is visible', async ({ page, context }) => {
  await addWords(page, 'AB abbey\nAC acid')
  await page.goto('/review')
  await expect(card(page)).toContainText('AB')
  const other = await context.newPage()
  await other.goto('/review')
  const gradeInOther = async (pair: string) => {
    await expect(card(other)).toContainText(pair)
    await other.keyboard.press('Enter')
    await other.keyboard.press('3')
  }
  await gradeInOther('AB')
  await expect(card(page)).toContainText('AC')
  await page.bringToFront()
  await page.keyboard.press('Enter')
  await expect(card(page)).toContainText('acid')
  await other.bringToFront()
  await gradeInOther('AC')
  await expect(other.getByRole('heading', { name: 'Done for now' })).toBeVisible()
  await page.waitForTimeout(500)
  await expect(button(page, /^Good/)).toBeVisible()
})

test('the keys of the flashcards: named where there is a mouse, and the arrows do nothing', async ({ page, isMobile }) => {
  await addWords(page, 'AB abbey\nAC acid')
  const line = (text: string) => page.getByRole('main').getByText(text, { exact: true })
  const isNamed = async (text: string) => {
    await expect(line(text)).toHaveCount(1)
    await expect(line(text)).toBeVisible({ visible: !isMobile })
  }
  for (const [address, grades] of [['/review', '1–4'], ['/drill/cards', '1, 3']]) {
    await page.goto(address)
    await expect(button(page, 'Show word')).toBeFocused()
    await isNamed('Space: show')
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', '3', '1']) await page.keyboard.press(key)
    await expect(button(page, 'Show word')).toBeVisible()
    // Also when nothing has the focus.
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    await page.keyboard.press('Space')
    await expect(button(page, /^Good/)).toBeVisible()
    await isNamed(`${grades}: grade · Space: good`)
    const text = await card(page).textContent()
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'Alt+3', 'Control+1', ...(address === '/review' ? [] : ['2', '4'])]) await page.keyboard.press(key)
    expect(await card(page).textContent()).toBe(text)
    await expect(button(page, /^Good/)).toBeVisible()
    await page.keyboard.press('Space')
    await expect(button(page, 'Show word')).toBeVisible()
    expect(await card(page).textContent()).not.toBe(text)
  }
  await page.goto('/drill/cards?typing=1')
  await expect(page.getByRole('textbox')).toBeFocused()
  await expect(page.getByText(/^Space:|Space: good/)).toHaveCount(0)
})

test('the screen stays on in the drill until it is finished, and not in the daily review', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          const { dataset } = document.documentElement
          const count = (change: number) => (dataset.locks = `${Number(dataset.locks ?? 0) + change}`)
          count(1)
          return Object.assign(new EventTarget(), { release: async () => void count(-1) })
        },
      },
    })
  })
  await addWords(page, 'AB abbey')
  await page.goto('/review')
  await expect(button(page, 'Show word')).toBeVisible()
  await page.goto('/drill')
  await expect(page.getByRole('link', { name: 'Start with 1 card' })).toBeVisible()
  await expect(page.locator('html[data-locks]')).toHaveCount(0)
  await page.getByRole('link', { name: 'Start with 1 card' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-locks', '1')
  await page.keyboard.press('Space')
  await page.keyboard.press('3')
  await expect(page.getByRole('heading', { name: 'Drill finished' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-locks', '0')
})
