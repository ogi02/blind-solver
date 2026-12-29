import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const startIn = (page: Page, language: 'en' | 'bg' = 'en', scramble = {}) =>
  page.addInitScript((device) => {
    if (!localStorage.getItem('blind-learner:device')) localStorage.setItem('blind-learner:device', device)
  }, JSON.stringify({ language, theme: 'dark', setupDone: true, scramble }))
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
const main = (page: Page) => page.getByRole('main')
const back = (page: Page) => page.getByRole('link', { name: 'Back', exact: true })
const wrong = (page: Page) => page.getByRole('link', { name: 'Some pieces are wrong?' })
const scrambler = (page: Page) => page.getByRole('link', { name: 'Open the scrambler' })
const toPractice = (page: Page) => page.getByRole('link', { name: 'Back to practice' })
const picture = (page: Page, name: string) => page.getByRole('button', { name })
const event = (page: Page, name: string) => page.getByRole('radio', { name })
const moves = (page: Page) => main(page).locator('p.font-mono')
const stage = (page: Page, name: string) => expect(page.getByRole('button', { name })).toHaveAttribute('aria-expanded', 'true')
const atFails = (page: Page) => expect(page.getByRole('heading', { name: 'When a solve fails', level: 1 })).toBeFocused()
const twist = 'Two corners twisted in place'
const FAILS = '/learn/fails'
const CORNERS = '/learn/path/corners?chapter=practice&stage=cornersBlind'

test('pictures and causes, with the keyboard, offline, on a small phone', async ({ page, context }) => {
  await startIn(page)
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.goto(FAILS)
  await expect(page.getByText('The pictures and causes are for solves with OP for edges and corners.')).toBeVisible()
  await expect(page.getByText('the number of letters is always even')).toBeVisible()
  const pictures = main(page).getByRole('button')
  await expect(pictures).toHaveCount(8)
  await picture(page, twist).focus()
  await page.keyboard.press('Enter')
  const details = page.getByRole('region', { name: twist })
  await expect(details).toContainText('such as M instead of J')
  await expect(details.getByText('An example. The wrong pieces are UBR, UFR.')).toBeAttached()
  // The same cube is not shown twice.
  await expect(details.locator('svg')).toHaveCount(0)
  // Below its own row, over the whole width.
  const [button, text] = [(await picture(page, twist).boundingBox())!, (await details.boundingBox())!]
  expect(text.y).toBeGreaterThanOrEqual(button.y + button.height)
  expect(text.width).toBeGreaterThan(300)
  expect(await fits(page)).toBe(true)
  await isAccessible(page)
  await expect(page.getByRole('link', { name: /^Next/ })).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(details).toHaveCount(0)
  await expect(page).toHaveURL(FAILS)
})

for (const language of ['en', 'bg'] as const) {
  test(`the first cause is in view after a tap on any picture, below the picture: ${language}`, async ({ page }) => {
    test.slow()
    await startIn(page, language)
    await page.setViewportSize({ width: 360, height: 640 })
    const pictures = main(page).getByRole('button')
    const check = async (index: number, from: string) => {
      await pictures.nth(index).click()
      const details = main(page).getByRole('region')
      await expect(details).toHaveCount(1)
      const [tile, heading, cause, nav] = await Promise.all(
        [pictures.nth(index), details.getByRole('heading'), details.getByRole('listitem').first(), page.getByRole('navigation').last()].map(async (one) => (await one.boundingBox())!),
      )
      expect(tile.y, `${from} → ${index}`).toBeGreaterThanOrEqual(0)
      expect(heading.y, `${from} → ${index}`).toBeGreaterThanOrEqual(tile.y + tile.height)
      expect(cause.y + cause.height, `${from} → ${index}`).toBeLessThanOrEqual(nav.y)
    }
    // Everything is measured, so the page has to have its last layout.
    const isReady = async () => {
      await expect(pictures).toHaveCount(8)
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
    }
    for (let index = 0; index < 8; index++) {
      await page.goto(FAILS)
      await isReady()
      await check(index, 'none')
    }
    for (let first = 0; first < 8; first++) {
      for (let second = 0; second < 8; second++) {
        if (first === second) continue
        await page.goto(`${FAILS}?picture=${['parity', 'edges', 'edgeCycle', 'cornerCycle', 'flip', 'twist', 'layers', 'many'][first]}`)
        await isReady()
        await check(second, String(first))
      }
    }
  })
}

test('from a practice and back to its stage, also after a reload, a lesson and the scrambler', async ({ page }) => {
  await startIn(page)
  await page.goto(CORNERS)
  const atPractice = async () => {
    await expect(page).toHaveURL(CORNERS)
    await stage(page, 'Corners, blindfolded')
  }
  await wrong(page).click()
  await atFails(page)
  await back(page).click()
  await atPractice()

  // The browser's back button does the same, also when a picture was opened.
  await wrong(page).click()
  await picture(page, twist).click()
  await expect(page).toHaveURL(`${FAILS}?picture=twist`)
  await page.goBack()
  await atPractice()

  await wrong(page).click()
  await picture(page, twist).click()
  await page.reload()
  await expect(picture(page, twist)).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('link', { name: 'Lesson: cycle breaks and twisted corners' }).click()
  await expect(page).toHaveURL('/learn/corner/op?chapter=breaks')
  // Through the parts of the lesson.
  await page.getByRole('link', { name: 'Previous', exact: true }).click()
  await page.getByRole('link', { name: 'Algorithms', exact: true }).click()
  await page.locator('#case-D').click()
  await back(page).click()
  await expect(page.locator('#case-D')).toBeFocused()
  await page.getByRole('link', { name: 'Letters', exact: true }).click()
  await back(page).click()
  await back(page).click()
  await atFails(page)
  await expect(picture(page, twist)).toHaveAttribute('aria-expanded', 'true')
  // The place that was left: the way to the lesson, below the pictures.
  await expect(page.getByRole('link', { name: 'Lesson: cycle breaks and twisted corners' })).toBeInViewport()
  await page.reload()
  await back(page).click()
  await atPractice()

  // The scrambler has the event of the practice, and leads to the practice, not back here.
  await wrong(page).click()
  await picture(page, twist).click()
  await expect(page.getByText('Your last scramble is still there')).toHaveCount(0)
  await scrambler(page).click()
  await expect(event(page, '3x3 corners')).toBeChecked()
  await expect(moves(page)).toBeVisible()
  await page.goBack()
  await expect(picture(page, twist)).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('Your last scramble is still there')).toBeVisible()
  await scrambler(page).click()
  await page.reload()
  await toPractice(page).click()
  await atPractice()
  // And from a step there is no way round in a circle.
  await back(page).click()
  await expect(page).toHaveURL('/learn')
})

test('from the scrambler of a practice and back to the same scramble', async ({ page }) => {
  await startIn(page)
  await page.goto('/learn/path/edges?chapter=practice&stage=edgesBlind')
  await scrambler(page).click()
  await expect(event(page, '3x3 edges')).toBeChecked()
  const shown = await moves(page).innerText()
  const atScrambler = async () => {
    await expect(event(page, '3x3 edges')).toBeChecked()
    await expect(moves(page)).toHaveText(shown)
  }
  await wrong(page).click()
  await atFails(page)
  await back(page).click()
  await atScrambler()
  await wrong(page).click()
  await page.reload()
  await picture(page, 'Two edges flipped in place').click()
  await page.getByRole('link', { name: 'Lesson: cycle breaks and flipped edges' }).click()
  await back(page).click()
  await atFails(page)
  await back(page).click()
  await atScrambler()
  // After a lesson the practice is not the entry before the scrambler.
  await toPractice(page).click()
  await expect(page).toHaveURL('/learn/path/edges?chapter=practice&stage=edgesBlind')

  // Another event in between.
  await scrambler(page).click()
  await wrong(page).click()
  await picture(page, 'Two edges flipped in place').click()
  await scrambler(page).click()
  await atScrambler()
  await event(page, '4BLD').check()
  await expect(wrong(page)).toHaveCount(0)
  await event(page, '3BLD').check()
  await expect(wrong(page)).toBeVisible()
  await page.goBack()
  await expect(picture(page, 'Two edges flipped in place')).toHaveAttribute('aria-expanded', 'true')
  await back(page).click()
  await atScrambler()
  // Again to all pictures.
  await wrong(page).click()
  await expect(main(page).getByRole('button', { expanded: true })).toHaveCount(0)
  await back(page).click()
  await toPractice(page).click()
  await expect(page).toHaveURL('/learn/path/edges?chapter=practice&stage=edgesBlind')
  await stage(page, 'Edges, blindfolded')
})

test('from Learn or by its address, also the old ones: back to Learn, and a scrambler without a practice', async ({ page }) => {
  await startIn(page, 'en', { event: 'edges' })
  await page.goto('/learn')
  const card = main(page).getByRole('link', { name: /When a solve fails/ })
  await expect(card).toHaveText('?When a solve failsWhat probably happened, with pictures, for OP')
  // Directly below the eight steps.
  await expect(main(page).getByRole('link').nth(8)).toHaveText(/When a solve fails/)
  await card.click()
  await atFails(page)
  await back(page).click()
  await expect(page).toHaveURL('/learn')
  // Read, and still without a status.
  await expect(card).toContainText('What probably happened')
  for (const address of [FAILS, '/learn/path/first?chapter=fails', '/learn/start?chapter=fails']) {
    await page.goto(address)
    await expect(page).toHaveURL(FAILS)
    await expect(page.getByRole('heading', { name: 'When a solve fails', level: 1 })).toBeVisible()
    await back(page).click()
    await expect(page).toHaveURL('/learn')
  }
  // The last used event with a 3x3, although another one was open after it.
  await page.goto('/scramble')
  await expect(event(page, '3x3 edges')).toBeChecked()
  await expect(wrong(page)).toHaveCount(0)
  await event(page, '5BLD').check()
  await page.goto(FAILS)
  await picture(page, twist).click()
  await scrambler(page).click()
  await expect(event(page, '3x3 edges')).toBeChecked()
  await expect(toPractice(page)).toHaveCount(0)
  await expect(wrong(page)).toHaveCount(0)
})

test('every open stage has the link, ticked or not', async ({ page }) => {
  await startIn(page)
  for (const [step, stages] of [['corners', ['cornersOpen', 'cornersBlind']], ['edges', ['edges', 'edgesBlind']], ['first', ['whole', 'wholeBlind']]] as const) {
    for (const [index, one] of stages.entries()) {
      await page.goto(`/learn/path/${step}?chapter=practice&stage=${one}`)
      await expect(wrong(page)).toHaveCount(1)
      await page.getByRole('button', { name: "I've done it" }).click()
      // Shown once it is stored.
      await expect(page.getByText(index ? /^Both done/ : '1 of 2 done')).toBeVisible()
      await page.goto(`/learn/path/${step}?chapter=practice&stage=${one}`)
      await expect(page.getByRole('button', { name: 'Not done yet' })).toBeVisible()
      await expect(wrong(page)).toHaveCount(1)
    }
  }
  await expect(page.getByText('If a few pieces are wrong at the end, that is normal.')).toBeVisible()
  await expect(page.getByText(/^Chapter \d/)).toHaveCount(0)
  // The other steps were not read, but step 7 has only its practice.
  await page.goto('/learn')
  await expect(main(page).getByRole('listitem').filter({ hasText: 'Getting your first solve' })).toContainText('Done')
})

test('multiblind has a heading of its own in Learn, not that of the big cubes', async ({ page }) => {
  await startIn(page)
  await page.goto('/learn')
  const several = page.locator('section', { has: page.getByRole('heading', { name: 'More than one cube' }) })
  await expect(several.getByRole('link')).toHaveCount(1)
  await expect(several.getByRole('link')).toContainText('Multiblind')
})
