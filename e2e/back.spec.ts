// Going back leads to the place that was left (#134).
import { expect, test, type Locator, type Page } from '@playwright/test'

const setUp = (page: Page, { device, user }: { device?: object; user?: object } = {}) =>
  page.addInitScript(
    ([deviceSettings, userSettings]) => {
      if (localStorage.getItem('blind-learner:device')) return
      localStorage.setItem('blind-learner:device', deviceSettings)
      localStorage.setItem('blind-learner:settings', userSettings)
    },
    [JSON.stringify({ language: 'en', theme: 'dark', setupDone: true, ...device }), JSON.stringify({ letters: 'ABCDEFGHIJKLMNOPQRSTUVWZ', ...user })],
  )
/** So that everything has to scroll. Only for tests with the tag `@phone`: the same size on a computer would only repeat them. */
const small = async (page: Page) => {
  await page.setViewportSize({ width: 360, height: 640 })
}
const arrow = (page: Page) => page.getByRole('link', { name: 'Back', exact: true })
const cross = (page: Page) => page.getByRole('link', { name: 'End session' })
const link = (page: Page, name: string | RegExp) => page.getByRole('main').getByRole('link', { name })
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })
const heading = (page: Page, name: string, level = 1) => expect(page.getByRole('heading', { name, level, exact: true })).toBeVisible()
/** Every font is there and nothing moves any more. Otherwise a place is measured that is another one when it is left. */
const isCalm = (page: Page) =>
  page.evaluate(async () => {
    await Promise.all([...document.fonts].map((font) => font.load()))
    for (let before = '', same = 0; same < 5; ) {
      await new Promise(requestAnimationFrame)
      const now = `${window.scrollY} ${document.documentElement.scrollHeight}`
      same = now === before ? same + 1 : 0
      before = now
    }
  })
const top = (page: Page) => page.evaluate(() => Math.round(window.scrollY))
const scrollTo = async (page: Page, y: number) => {
  await isCalm(page)
  await page.evaluate((to) => window.scrollTo(0, to), y)
  await isCalm(page)
  await expect.poll(() => top(page)).toBe(y)
}
/** Where it is on the screen. */
const topOf = async (locator: Locator) => Math.round((await locator.boundingBox())!.y)
/** Scrolls it to the middle of the screen. Returns how far the page is scrolled. */
const toMiddle = async (page: Page, locator: Locator) => {
  await isCalm(page)
  await locator.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await isCalm(page)
  return top(page)
}
const isAt = (page: Page, y: number) => expect.poll(() => top(page)).toBe(y)
const isStill = (locator: Locator, y: number) => expect.poll(async () => Math.abs((await topOf(locator)) - y)).toBeLessThanOrEqual(1)
/** A tap sooner than this after a new pair is not meant. */
const settle = (page: Page) => page.waitForTimeout(450)

const WAYS = {
  arrow: (page: Page) => arrow(page).click(),
  phone: (page: Page) => page.goBack(),
  'arrow after a reload': async (page: Page) => {
    await page.reload()
    await arrow(page).click()
  },
  'phone after a reload': async (page: Page) => {
    await page.reload()
    await page.goBack()
  },
}

for (const [way, back] of Object.entries(WAYS)) {
  test(`a lesson is where it was, with every picture at its step: ${way}`, { tag: '@phone' }, async ({ page }) => {
    await setUp(page)
    await small(page)
    await page.goto('/learn/corner/orozco?chapter=special')
    // The last two are commutators, which have steps.
    const pictures = page.getByRole('group', { name: 'What the algorithm does on the cube' }).filter({ has: page.getByRole('button', { name: 'Next' }) })
    await page.getByRole('button', { name: 'Show on the cube' }).last().click()
    await page.getByRole('button', { name: 'Show on the cube' }).last().click()
    await expect(pictures).toHaveCount(2)
    const step = (picture: Locator, number: number) => expect(picture.locator('[aria-live]').getByText(`Step ${number} of`)).toBeVisible()
    for (const [picture, number] of [[pictures.first(), 2], [pictures.last(), 4]] as const) {
      for (let at = 1; at < number; at++) await picture.getByRole('button', { name: 'Next' }).click()
      await step(picture, number)
    }
    // The way to the letters is in the header, so the page is at the top then.
    await page.getByRole('link', { name: 'Letters', exact: true }).click()
    await heading(page, 'Letters')
    await back(page)
    await expect(page).toHaveURL('/learn/corner/orozco?chapter=special')
    await step(pictures.first(), 2)
    await step(pictures.last(), 4)

    // The next chapter and back, from the end.
    const y = await toMiddle(page, link(page, 'Next'))
    expect(y).toBeGreaterThan(1000)
    await link(page, 'Next').click()
    await expect(page).not.toHaveURL(/special/)
    await isAt(page, 0)
    if (way.includes('reload')) await page.reload()
    await page.goBack()
    await expect(page).toHaveURL(/special/)
    await step(pictures.last(), 4)
    await isAt(page, y)
    // And forward again.
    await page.goForward()
    await expect(page).not.toHaveURL(/special/)
    await isAt(page, 0)
    await page.goBack()
    await isAt(page, y)
  })

  test(`Learn and Train show all methods as before: ${way}`, { tag: '@phone' }, async ({ page }) => {
    await setUp(page)
    await small(page)
    for (const [address, lesson] of [['/learn', '/learn/edge/m2'], ['/train', '/train/edge/m2']]) {
      await page.goto(address)
      await expect(link(page, /^M2/)).toHaveCount(0)
      await page.getByRole('radio', { name: 'All methods' }).check()
      // Train has it near the top.
      if (address === '/train') await scrollTo(page, 60)
      else await toMiddle(page, link(page, /^M2/))
      const y = await top(page)
      expect(y).toBeGreaterThan(0)
      await link(page, /^M2/).click()
      await expect(page).toHaveURL(lesson)
      if (address === '/train') {
        // The drill has a cross instead of the arrow.
        if (way.includes('reload')) await page.reload()
        await (way.includes('arrow') ? cross(page).click() : page.goBack())
      } else {
        const chapters = way.includes('arrow') ? 3 : 0
        for (let read = 0; read < chapters; read++) {
          const before = page.url()
          await link(page, 'Next').click()
          await expect(page).not.toHaveURL(before)
        }
        await back(page)
      }
      await expect(page).toHaveURL(address)
      await expect(page.getByRole('radio', { name: 'All methods' })).toBeChecked()
      await expect(link(page, /^M2/)).toBeInViewport({ ratio: 1 })
      await isAt(page, y)
    }
  })

  test(`Settings are at the row that was opened: ${way}`, { tag: '@phone' }, async ({ page }) => {
    test.slow()
    await setUp(page)
    await small(page)
    await page.goto('/')
    await page.getByRole('link', { name: 'Settings' }).click()
    await heading(page, 'Settings')
    const rows = page.getByRole('main').getByRole('link')
    const addresses = await rows.evaluateAll((links) => links.map((row) => row.getAttribute('href')!))
    expect(addresses).toEqual(['/login', '/settings/orientation', '/settings/letters', '/settings/cards', '/settings/methods', '/settings/learning', '/pairs/import', '/about'])
    for (const address of addresses) {
      const row = page.getByRole('main').locator(`a[href="${address}"]`)
      const y = await toMiddle(page, row)
      await row.click()
      await expect(page).toHaveURL(address)
      // The login has no arrow once the setup is done.
      if (address === '/login') await page.goBack()
      else await back(page)
      await expect(page).toHaveURL('/settings')
      await expect(row).toBeInViewport({ ratio: 1 })
      await isAt(page, y)
    }
    // Nothing is left over in the history.
    await arrow(page).click()
    await expect(page).toHaveURL('/')
  })

  test(`"I hold it differently" is where it was: ${way}`, { tag: '@phone' }, async ({ page }) => {
    await setUp(page)
    await small(page)
    const differently = link(page, 'I hold it differently')
    for (const address of ['/learn/letters', '/learn/path/letters', '/scramble/mbld']) {
      await page.goto(address)
      await expect(differently).toBeVisible()
      const y = await toMiddle(page, differently)
      if (address === '/learn/letters') expect(y).toBeGreaterThan(300)
      await differently.click()
      await heading(page, 'Reference orientation')
      await page.getByRole('radiogroup', { name: 'Top' }).getByRole('radio', { name: 'Yellow' }).check()
      await back(page)
      await expect(page).toHaveURL(address)
      await expect(differently).toBeInViewport({ ratio: 1 })
      await isAt(page, y)
    }
  })
}

test.describe('the list of pairs', { tag: '@phone' }, () => {
  test.beforeEach(async ({ page }) => {
    await setUp(page)
    await small(page)
    await page.goto('/')
    await tab(page, 'Pairs').click()
    await expect(page.locator('#pair-AA')).toBeVisible()
  })
  const letter = (page: Page, name: string) => page.getByRole('navigation', { name: 'Go to a letter' }).getByRole('button', { name, exact: true })
  const marked = (page: Page, name: string) => expect(page.getByRole('navigation', { name: 'Go to a letter' }).locator('[aria-current]')).toHaveText(name)
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
  const word = (page: Page) => page.getByLabel('Word', { exact: true })
  const isWhole = async (page: Page, pair: string) => {
    const cell = page.locator(`#pair-${pair}`)
    await expect(cell).toBeFocused()
    await expect
      .poll(async () => {
        const { y, height } = (await cell.boundingBox())!
        const bar = (await page.getByRole('navigation', { name: 'Go to a letter' }).boundingBox())!
        return y >= bar.y + bar.height && y + height <= 580
      })
      .toBe(true)
  }

  for (const [way, back] of Object.entries({
    ...WAYS,
    cancel: (page: Page) => button(page, 'Cancel').click(),
    save: async (page: Page) => {
      await word(page).fill('pedal')
      await button(page, 'Save').click()
    },
  })) {
    test(`is where it was, and its letter is marked until it is scrolled: ${way}`, async ({ page }) => {
      for (const [name, pair] of [['P', 'PD'], ['Q', 'QB'], ['Z', 'ZZ']]) {
        await letter(page, name).click()
        // At the end of the list the last letter does not get to the top.
        if (name !== 'Z') await marked(page, name)
        await page.locator(`#pair-${pair}`).scrollIntoViewIfNeeded()
        await isCalm(page)
        const y = await topOf(page.locator(`#pair-${pair}`))
        await page.locator(`#pair-${pair}`).click()
        await expect(page).toHaveURL(`/pairs/${pair}`)
        await expect(word(page)).toBeVisible()
        await back(page)
        await expect(page).toHaveURL('/pairs')
        await isWhole(page, pair)
        await isStill(page.locator(`#pair-${pair}`), y)
        await marked(page, name)
      }
      await page.mouse.move(180, 400)
      await page.evaluate(() => window.scrollTo(0, 0))
      await marked(page, 'A')
      // One entry in the history, however often a pair was opened.
      await page.goBack()
      await expect(page).toHaveURL('/')
    })
  }

  test('a pair of the row above the marked section', async ({ page }) => {
    // The bar says O here, because more of it is on the screen.
    await letter(page, 'P').click()
    await marked(page, 'P')
    await page.evaluate(() => window.scrollBy(0, -150))
    await marked(page, 'O')
    await isCalm(page)
    const y = await topOf(page.locator('#pair-PD'))
    await page.locator('#pair-PD').click()
    await button(page, 'Cancel').click()
    await isStill(page.locator('#pair-PD'), y)
    await marked(page, 'P')
    await page.evaluate(() => window.scrollBy(0, 2))
    await marked(page, 'O')
  })

  test('scrolls to the last pair after "Save and next", and stays where it is for a near one', async ({ page }) => {
    await letter(page, 'P').click()
    await expect(page.locator('#pair-PA')).toBeInViewport()
    await isCalm(page)
    const y = await topOf(page.locator('#pair-PB'))
    const before = await top(page)
    await page.locator('#pair-PA').click()
    await word(page).fill('panda')
    await settle(page)
    await button(page, 'Save and next').click()
    await expect(page).toHaveURL('/pairs/PB')
    await arrow(page).click()
    await isWhole(page, 'PB')
    await isStill(page.locator('#pair-PB'), y)
    // From the lower edge of the screen to a pair below it.
    await expect(page.locator('#pair-RC')).not.toBeInViewport()
    await page.locator('#pair-QL').click()
    await settle(page)
    while (!page.url().endsWith('RC')) {
      const from = page.url()
      await button(page, 'Skip').click()
      await expect(page).not.toHaveURL(from)
      await settle(page)
    }
    await page.reload()
    await page.goBack()
    await expect(page).toHaveURL('/pairs')
    await isWhole(page, 'RC')
    await marked(page, 'R')
    expect(await top(page)).toBeGreaterThan(before)
    // Scrolled away, it is not looked for again.
    await scrollTo(page, 200)
    await tab(page, 'Train').click()
    await heading(page, 'Algorithm trainer')
    await page.goBack()
    await isAt(page, 200)
    await marked(page, 'A')
    await page.reload()
    await isAt(page, 200)
  })

  test('keeps the search and "Only empty", also when the pair is gone from it', async ({ page }) => {
    await page.locator('#pair-AB').click()
    await word(page).fill('abbey')
    await button(page, 'Save').click()
    await button(page, 'Only empty').click()
    await expect(page.locator('#pair-AB')).toHaveCount(0)
    await letter(page, 'P').click()
    await page.locator('#pair-PD').click()
    await word(page).fill('pedal')
    await button(page, 'Save').click()
    await isWhole(page, 'PE')
    await marked(page, 'P')
    await page.locator('#pair-PE').click()
    await page.reload()
    await arrow(page).click()
    await expect(button(page, 'Only empty')).toHaveAttribute('aria-pressed', 'true')
    await isWhole(page, 'PE')
    await button(page, 'Only empty').click()
    // Found by its word, which is then cleared.
    await page.getByRole('searchbox').fill('abbey')
    await page.locator('#pair-AB').click()
    await page.getByRole('button', { name: 'Clear pair' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Clear pair' }).click()
    await expect(page.getByText('0 pairs found')).toBeVisible()
    await expect(page.getByRole('searchbox')).toHaveValue('abbey')
  })

  test('unsaved words are still asked about, and the place is kept', async ({ page }) => {
    await letter(page, 'P').click()
    await isCalm(page)
    const y = await topOf(page.locator('#pair-PD'))
    await page.locator('#pair-PD').click()
    const dialog = page.getByRole('dialog', { name: 'Discard your changes?' })
    await word(page).fill('pedal')
    for (const leave of [WAYS.arrow, WAYS.phone]) {
      await leave(page)
      await dialog.getByRole('button', { name: 'Keep editing' }).click()
      await expect(word(page)).toHaveValue('pedal')
    }
    await arrow(page).click()
    await dialog.getByRole('button', { name: 'Discard' }).click()
    await expect(page).toHaveURL('/pairs')
    await isWhole(page, 'PD')
    await isStill(page.locator('#pair-PD'), y)
  })

  test('a double tap on the arrow goes back once', async ({ page }) => {
    await page.locator('#pair-AD').click()
    await expect(page).toHaveURL('/pairs/AD')
    await arrow(page).evaluate((element: HTMLElement) => {
      element.click()
      element.click()
    })
    await expect(page.locator('#pair-AD')).toBeFocused()
    await page.waitForTimeout(300)
    await expect(page).toHaveURL('/pairs')
  })
})

test('a lesson opened without a chapter is at the chapter that was left, also when it is read by now', { tag: '@phone' }, async ({ page }) => {
  await setUp(page)
  await small(page)
  await page.goto('/learn')
  await page.getByRole('radio', { name: 'All methods' }).check()
  await link(page, /^r2/).click()
  await heading(page, 'How it works', 2)
  const y = await toMiddle(page, link(page, 'Next'))
  await link(page, 'Next').click()
  await expect(page).toHaveURL(/chapter=/)
  for (const reload of [false, true]) {
    if (reload) await page.reload()
    await page.goBack()
    await expect(page).toHaveURL('/learn/wing/r2')
    await heading(page, 'How it works', 2)
    await isAt(page, y)
    await page.goForward()
    await expect(page).toHaveURL(/chapter=/)
  }
  // Opened again, it goes on after it.
  await arrow(page).click()
  await link(page, /^r2/).click()
  await expect(page.getByRole('heading', { level: 2 }).first()).not.toHaveText('How it works')
})

test('a tab starts fresh, and a page opened by its address leads to its parent', { tag: '@phone' }, async ({ page }) => {
  await setUp(page)
  await small(page)
  await page.goto('/learn')
  await page.getByRole('radio', { name: 'All methods' }).check()
  const y = await toMiddle(page, link(page, /^r2/))
  await link(page, /^r2/).click()
  await heading(page, 'How it works', 2)
  await tab(page, 'Learn').click()
  await expect(page.getByRole('radio', { name: 'Learning', exact: true })).toBeChecked()
  await isAt(page, 0)
  // The same page a second time in the history: each has its own place.
  await page.goBack()
  await page.goBack()
  await expect(page.getByRole('radio', { name: 'All methods' })).toBeChecked()
  await isAt(page, y)

  for (const [address, parent] of [
    ['/learn/wing/r2', '/learn'], ['/settings/letters', '/settings'], ['/settings/orientation', '/settings'], ['/learn/letters', '/learn'],
    ['/pairs/import', '/pairs'], ['/pairs/PD', '/pairs'], ['/scramble/history', '/scramble'],
  ]) {
    // The page before it in the history is another one.
    await page.goto('/train')
    await page.goto(address)
    await arrow(page).click()
    await expect(page, address).toHaveURL(parent)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  }
  await page.goto('/train/wing/r2')
  await cross(page).click()
  await expect(page).toHaveURL('/train')
  await isAt(page, 0)
  // An earlier visit is not the place that was left.
  await page.goto('/learn')
  await page.getByRole('radio', { name: 'All methods' }).check()
  await tab(page, 'Home').click()
  await link(page, /Start here/).click()
  await arrow(page).click()
  await expect(page).toHaveURL('/learn')
  await expect(page.getByRole('radio', { name: 'Learning', exact: true })).toBeChecked()
})

test('pages opened by their address in one tab do not share a place', { tag: '@phone' }, async ({ page }) => {
  await setUp(page)
  await small(page)
  await page.goto('/settings')
  await heading(page, 'Settings')
  await scrollTo(page, 400)
  await page.goto('/about')
  await expect(arrow(page)).toBeVisible()
  await scrollTo(page, 150)
  await page.goBack()
  await expect(page).toHaveURL('/settings')
  await isAt(page, 400)
  await page.goForward()
  await expect(page).toHaveURL('/about')
  await isAt(page, 150)
})

test('in another language the row is still at the same place', { tag: '@phone' }, async ({ page }) => {
  await setUp(page, { device: { language: 'bg' } })
  await small(page)
  await page.goto('/learn')
  await page.getByRole('main').getByRole('radio').last().check()
  const row = page.getByRole('main').locator('a[href="/learn/wing/r2"]')
  await toMiddle(page, row)
  const before = await topOf(row)
  await row.click()
  await expect(page).toHaveURL('/learn/wing/r2')
  await page.evaluate(() => {
    const device = JSON.parse(localStorage.getItem('blind-learner:device')!)
    localStorage.setItem('blind-learner:device', JSON.stringify({ ...device, language: 'en', theme: 'light' }))
  })
  await page.reload()
  await arrow(page).click()
  await heading(page, 'Learn')
  await isStill(row, before)
})

test('a method that is hidden meanwhile leaves the rest as it was', { tag: '@phone' }, async ({ page, context }) => {
  await setUp(page)
  await small(page)
  await page.goto('/train')
  await toMiddle(page, link(page, /^r2/))
  await link(page, /^r2/).click()
  await expect(cross(page)).toBeVisible()
  // In another tab of the browser.
  const other = await context.newPage()
  await other.goto('/settings/methods')
  await other.getByRole('radiogroup', { name: 'Wings' }).getByRole('radio', { name: 'None' }).check()
  await other.goto('/train')
  await expect(link(other, /^U2/).first()).toBeVisible()
  await expect(link(other, /^r2/)).toHaveCount(0)
  await other.close()
  await page.reload()
  await cross(page).click()
  await expect(page).toHaveURL('/train')
  await heading(page, 'Algorithm trainer')
  await expect(link(page, /^U2/).first()).toBeVisible()
  await expect(link(page, /^r2/)).toHaveCount(0)
})

test.describe('with content that comes late', () => {
  // Otherwise the service worker answers.
  test.use({ serviceWorkers: 'block' })

  test('fonts: the lesson moves to its place when they are there', { tag: '@phone' }, async ({ page }) => {
    await setUp(page)
    await small(page)
    await page.goto('/learn/path/corners?chapter=tracing')
    const compare = link(page, 'Compare after every letter')
    const y = await toMiddle(page, compare)
    await compare.click()
    await heading(page, 'Compare after every letter')
    let release = () => {}
    const released = new Promise<void>((resolve) => (release = resolve))
    await page.route(/\.woff2/, async (route) => {
      await released
      await route.continue()
    })
    await page.reload()
    await arrow(page).click()
    await expect(page).toHaveURL('/learn/path/corners?chapter=tracing')
    await expect(compare).toBeInViewport({ ratio: 1 })
    release()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await isAt(page, y)
    await page.waitForTimeout(300)
    await isAt(page, y)
  })

  test('algorithms: the list waits for them, unless the user scrolls first', { tag: '@phone' }, async ({ page }) => {
    await setUp(page)
    await small(page)
    const address = '/learn/edge/3style?view=algs&first=F'
    for (const scrolls of [false, true]) {
      await page.goto(address)
      const pair = page.locator('#case-FT')
      const y = await toMiddle(page, pair)
      expect(y).toBeGreaterThan(300)
      await pair.click()
      await heading(page, 'Algorithm for FT')
      await page.goto('/about')
      let release = () => {}
      const released = new Promise<void>((resolve) => (release = resolve))
      await page.route(/three-style-edges/, async (route) => {
        await released
        await route.continue()
      })
      // Two pages back: the list, in a new document.
      await page.evaluate(() => history.go(-2))
      await expect(page).toHaveURL(address)
      await heading(page, '3-style: 3x3 edges')
      await expect(pair).toHaveCount(0)
      if (scrolls) {
        await page.mouse.move(180, 300)
        // The page hears about it a moment later.
        await page.evaluate(() => addEventListener('wheel', () => (document.body.dataset.wheel = 'heard'), { once: true }))
        await page.mouse.wheel(0, 20)
        await expect(page.locator('body')).toHaveAttribute('data-wheel', 'heard')
      }
      release()
      await expect(pair).toBeAttached()
      await page.waitForTimeout(300)
      if (scrolls) expect(await top(page)).toBeLessThan(100)
      else await isAt(page, y)
      await page.unrouteAll({ behavior: 'wait' })
    }
  })
})

test('the algorithms of a lesson, and the row with the import', { tag: '@phone' }, async ({ page }) => {
  await setUp(page)
  await small(page)
  // A list of single letters, and of pairs.
  for (const [address, item, title] of [
    ['/learn/edge/m2?view=algs&chapter=idea', '#case-R', 'Algorithm for R'],
    ['/learn/edge/3style?view=algs&chapter=idea&first=F', '#case-FT', 'Algorithm for FT'],
  ]) {
    await page.goto(address)
    const y = await toMiddle(page, page.locator(item))
    for (const back of [...Object.values(WAYS), (at: Page) => link(at, 'Cancel').click()]) {
      await page.locator(item).click()
      await heading(page, title)
      await back(page)
      await expect(page).toHaveURL(address)
      await expect(page.locator(item)).toBeFocused()
      await isAt(page, y)
    }
  }
  const row = page.getByRole('button', { name: 'Buffer, parity, import and export' })
  await row.click()
  const open = link(page, 'Import a comm sheet')
  const y = await toMiddle(page, open)
  for (const back of Object.values(WAYS)) {
    await open.click()
    await expect(page).toHaveURL(/import/)
    await back(page)
    await expect(open).toBeInViewport({ ratio: 1 })
    await isAt(page, y)
  }
})

test('from MBLD the phone goes back to the other events', async ({ page }) => {
  await setUp(page)
  for (const back of [WAYS.phone, WAYS.arrow]) {
    await page.goto('/')
    await tab(page, 'Scramble').click()
    // The tab leads to the last event.
    if (page.url().endsWith('mbld')) await arrow(page).click()
    await page.getByRole('radio', { name: '4BLD' }).check()
    await link(page, 'MBLD').click()
    await expect(page).toHaveURL('/scramble/mbld')
    await back(page)
    await expect(page).toHaveURL('/scramble')
    await expect(page.getByRole('radio', { name: '4BLD' })).toBeChecked()
  }
})

test('a drill that was closed leaves the choice as it was', async ({ page }) => {
  await setUp(page)
  await page.goto('/train')
  await page.getByRole('radio', { name: 'All methods' }).check()
  await link(page, /^3-style/).first().click()
  await page.getByLabel('First letter').selectOption('B')
  await link(page, /^Drill/).click()
  await expect(page).toHaveURL('/train/edge/3style/session?first=B')
  await page.reload()
  await cross(page).click()
  await expect(page).toHaveURL('/train/edge/3style?first=B')
  await arrow(page).click()
  await expect(page).toHaveURL('/train')
  await expect(page.getByRole('radio', { name: 'All methods' })).toBeChecked()
  await page.goForward()
  await expect(page.getByLabel('First letter')).toHaveValue('B')
})

for (const [name, get] of [
  ['returned to', async (page: Page) => void (await page.reload())],
  ['reached from MBLD', async (page: Page) => {
    await page.goto('/scramble/mbld')
    await arrow(page).click()
  }],
] as const) {
  test(`the scrambler and MBLD in two tabs leave each other alone: ${name}`, async ({ page, context }) => {
    await setUp(page)
    await page.goto('/scramble')
    await expect(page.getByRole('radio', { name: '3BLD' })).toBeVisible()
    await get(page)
    await expect(page).toHaveURL('/scramble')
    await expect(page.getByRole('radio', { name: '3BLD' })).toBeVisible()
    const other = await context.newPage()
    for (const each of [page, other]) {
      if (each === other) await other.goto('/about')
      await each.evaluate(() => addEventListener('storage', () => (document.body.dataset.changes = `${Number(document.body.dataset.changes ?? 0) + 1}`)))
    }
    await tab(other, 'Scramble').click()
    if (!other.url().endsWith('mbld')) await link(other, 'MBLD').click()
    await expect(other).toHaveURL('/scramble/mbld')
    await page.waitForTimeout(1000)
    for (const each of [page, other]) expect(await each.evaluate(() => Number(document.body.dataset.changes ?? 0))).toBeLessThan(5)
    await expect(page).toHaveURL('/scramble')
    await expect(page.getByRole('radio', { name: '3BLD' })).toBeVisible()
    await expect(other).toHaveURL('/scramble/mbld')
    // Nor is there a way that is closed: the arrow of MBLD, while the other tab is still there.
    await arrow(other).click()
    await expect(other).toHaveURL('/scramble')
    await expect(other.getByRole('radio', { name: '3BLD' })).toBeVisible()
  })
}

test('the way on after an example solve starts the next one, also when that was looked at before', async ({ page }) => {
  await setUp(page)
  const next = page.getByRole('button', { name: 'Next', exact: true })
  const solveToEnd = async (number: number) => {
    await page.locator(`main a[href="/learn/path/solves/${number}"]`).click()
    await expect(page).toHaveURL(`/learn/path/solves/${number}`)
    // To the last part, and from there step by step.
    await page.getByRole('group', { name: 'Parts of the solve' }).getByRole('button').last().click()
    while (await next.count()) await next.click()
    await expect(link(page, 'All example solves')).toBeVisible()
    // A tap sooner than this is not meant for the link.
    await settle(page)
  }
  await page.goto('/learn/path/solves')
  await solveToEnd(2)
  await link(page, 'All example solves').click()
  await solveToEnd(1)
  await link(page, 'Go to solve 2').click()
  await expect(page).toHaveURL('/learn/path/solves/2')
  await expect(page.getByRole('button', { name: 'Start again' })).toHaveCount(0)
  await expect(next).toBeVisible()
  // It is a new entry, and the arrow leads to the solve before.
  await page.goBack()
  await expect(page).toHaveURL('/learn/path/solves/1')
  await expect(link(page, 'Go to solve 2')).toBeVisible()

  // After the last one, to the next step of the path, although that was looked at before.
  await page.goto('/learn/path/first')
  await tab(page, 'Learn').click()
  await page.locator('main a[href^="/learn/path/solves"]').click()
  await solveToEnd(10)
  const before = await page.evaluate(() => history.length)
  await page.locator('main a[href^="/learn/path/first"]').click()
  await expect(page).toHaveURL(/path\/first/)
  expect(await page.evaluate(() => history.length)).toBe(before + 1)
})

test('the arrow works when the browser has already dropped the page from its history', async ({ page }) => {
  test.slow()
  await setUp(page)
  await page.goto('/learn')
  await page.getByRole('radio', { name: 'All methods' }).check()
  await page.locator('main a[href="/learn/edge/m2"]').click()
  for (let turn = 0; turn < 27; turn++) {
    await link(page, 'Next').click()
    await heading(page, 'Buffer and helper', 2)
    await link(page, 'Previous').click()
    await heading(page, 'How it works', 2)
  }
  // Pages after this one in the history, so that its length alone does not say how far back it goes.
  await page.goBack()
  await page.goBack()
  await heading(page, 'How it works', 2)
  await arrow(page).evaluate((element: HTMLElement) => {
    element.click()
    element.click()
  })
  await expect(page).toHaveURL('/learn')
  await heading(page, 'Learn')
  await page.waitForTimeout(1500)
  await expect(page).toHaveURL('/learn')
  await page.goBack()
  await expect(page).toHaveURL(/edge\/m2/)
})

test.describe('in a browser that does not say what is in its history', () => {
  /** `delay`: when it goes back, in ms. `null`: never. */
  const withoutEntries = (page: Page, delay: number | null) =>
    page.evaluate((wait) => {
      Object.defineProperty(window, 'navigation', { value: undefined, configurable: true })
      const go = history.go.bind(history)
      history.go = (steps) => void (wait !== null && setTimeout(() => go(steps), wait))
    }, delay)
  const length = (page: Page) => page.evaluate(() => history.length)
  const twice = (locator: Locator) =>
    locator.evaluate((element: HTMLElement) => {
      element.click()
      element.click()
    })

  test('a page that is not there any more is opened, once', async ({ page }) => {
    await setUp(page)
    for (const [address, open, back] of [
      ['/learn', 'a[href="/learn/letters"], a[href^="/learn/path/letters"]', arrow],
      ['/train', 'a[href="/train/wing/r2"]', cross],
      ['/learn/edge/m2?view=algs&chapter=idea', '#case-R', (at: Page) => link(at, 'Cancel')],
    ] as const) {
      await page.goto(address)
      await page.getByRole('main').locator(open).first().click()
      await expect(back(page)).toBeVisible()
      await withoutEntries(page, null)
      const before = await length(page)
      await twice(back(page))
      await expect(page).toHaveURL(address)
      await page.waitForTimeout(1500)
      await expect(page).toHaveURL(address)
      expect(await length(page)).toBe(before + 1)
    }
  })

  test('one that comes late is not opened a second time', async ({ page }) => {
    await setUp(page)
    await page.goto('/learn')
    await page.getByRole('radio', { name: 'All methods' }).check()
    await page.locator('main a[href="/learn/edge/m2"]').click()
    await link(page, 'Next').click()
    await expect(page).toHaveURL(/chapter=/)
    await withoutEntries(page, 600)
    const before = await length(page)
    await twice(arrow(page))
    await expect(page).toHaveURL('/learn')
    await page.waitForTimeout(1500)
    await expect(page).toHaveURL('/learn')
    expect(await length(page)).toBe(before)
    await expect(page.getByRole('radio', { name: 'All methods' })).toBeChecked()
  })

  for (const delay of [0, null]) {
    test(`unsaved words are asked about once: ${delay === null ? 'the page is gone' : 'the page is there'}`, { tag: '@phone' }, async ({ page }) => {
      await small(page)
      await setUp(page)
      await page.goto('/pairs')
      await page.locator('#pair-AD').click()
      await page.getByLabel('Word', { exact: true }).fill('adder')
      await withoutEntries(page, delay)
      const dialog = page.getByRole('dialog', { name: 'Discard your changes?' })
      await arrow(page).click()
      await dialog.getByRole('button', { name: 'Keep editing' }).click()
      await page.waitForTimeout(1500)
      await expect(dialog).toHaveCount(0)
      await expect(page).toHaveURL('/pairs/AD')
      await arrow(page).click()
      await dialog.getByRole('button', { name: 'Discard' }).click()
      await expect(page).toHaveURL('/pairs')
      await page.waitForTimeout(1500)
      await expect(dialog).toHaveCount(0)
      await expect(page).toHaveURL('/pairs')
    })
  }
})

test('on a laptop the list next to the editor stays where it is', { tag: '@desktop' }, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await setUp(page)
  await page.goto('/')
  await tab(page, 'Pairs').click()
  await page.getByRole('navigation', { name: 'Go to a letter' }).getByRole('button', { name: 'P', exact: true }).click()
  await isCalm(page)
  const first = page.locator('#pair-PD')
  const second = page.locator('#pair-SD')
  const y = await topOf(first)
  await first.click()
  await expect(page).toHaveURL('/pairs/PD')
  await heading(page, 'PD', 2)
  await isStill(first, y)
  await toMiddle(page, second)
  const [firstLeft, secondLeft] = [await topOf(first), await topOf(second)]
  await second.click()
  await expect(page).toHaveURL('/pairs/SD')
  await heading(page, 'SD', 2)
  await isStill(second, secondLeft)
  await page.reload()
  await heading(page, 'SD', 2)
  await isStill(second, secondLeft)
  await page.goBack()
  await heading(page, 'PD', 2)
  await isStill(first, firstLeft)
  await page.reload()
  await heading(page, 'PD', 2)
  await isStill(first, firstLeft)
  await page.goBack()
  await expect(page).toHaveURL('/pairs')
  await expect(page.getByText('Choose a pair to edit it.')).toBeVisible()
  await isStill(first, y)
})
