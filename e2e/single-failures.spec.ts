// Own algorithms and progress when one thing fails (#156): the file of a 3-style set, the storage, or a page left too soon.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const setUp = (page: Page, device: object = {}) =>
  page.addInitScript((settings) => {
    if (localStorage.getItem('blind-learner:device')) return
    localStorage.setItem('blind-learner:device', settings)
    localStorage.setItem('blind-learner:settings', '{"letters":"ABCDEFGHIJKLMNOPQRSTUVWZ"}')
  }, JSON.stringify({ language: 'en', theme: 'dark', setupDone: true, ...device }))
const main = (page: Page) => page.getByRole('main')
const link = (page: Page, name: string | RegExp) => main(page).getByRole('link', { name, exact: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const arrow = (page: Page) => page.getByRole('link', { name: 'Back', exact: true })
const heading = (page: Page, name: string | RegExp, level = 1) => expect(page.getByRole('heading', { name, level })).toBeVisible()
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

/** As a sync writes them: the pages hear about it through the live query of another tab, or read it when they open. */
const store = async (page: Page, algs: Record<string, string>) => {
  await page.goto('/about')
  await page.evaluate(
    (all) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('blind-learner')
        opening.onerror = () => reject(opening.error)
        opening.onsuccess = () => {
          const writing = opening.result.transaction('records', 'readwrite')
          for (const [id, text] of Object.entries(all))
            writing.objectStore('records').put({ kind: 'alg', id, data: { text }, deleted: false, updatedAt: 1, dirty: 0 })
          writing.oncomplete = () => {
            opening.result.close()
            resolve()
          }
          writing.onerror = () => reject(writing.error)
        }
      }),
    algs,
  )
}
const M2_R = "U' L U D D'"
const PT = "R U R' D' R U' R' D"

test.describe('without the file of the 3-style corners', { tag: '@phone' }, () => {
  // Otherwise the service worker answers.
  test.use({ serviceWorkers: 'block' })
  const FILE = /three-style-corners/
  const missing = 'The algorithms could not be loaded. Check your connection.'
  test.beforeEach(async ({ page }) => {
    await setUp(page)
    await store(page, { 'edge/m2/R': M2_R, 'edge/op/L': 'L Lw2', 'corner/3style/PT': PT })
    await page.route(FILE, (route) => route.abort())
  })

  test('own algorithms of the other methods are shown, drilled and saved', async ({ page }) => {
    await page.goto('/learn/edge/m2?view=algs')
    await expect(page.locator('#case-R')).toContainText('yours')
    await expect(page.locator('#case-R')).toContainText(M2_R)
    await page.locator('#case-E').click()
    await page.getByRole('textbox', { name: 'Your algorithm' }).fill("B L' B' D D'")
    await button(page, 'Save').click()
    await expect(page.locator('#case-E')).toContainText('yours')
    await expect(page.getByRole('alert')).toHaveCount(0)
    await page.goto('/train/edge/op')
    await expect(button(page, 'Show algorithm')).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  for (const [name, address, there] of [
    ['the list', '/learn/corner/3style?view=algs&first=P', "R U R' D' R U' R' D"],
    ['the page of a pair', '/learn/corner/3style/PT', 'Picture of your algorithm'],
    ['the drill', '/train/corner/3style/session?first=P&second=T', 'Show algorithm'],
  ]) {
    test(`its own pages say so, and then have the own algorithms: ${name}`, async ({ page }) => {
      await page.goto(address)
      await expect(page.getByText(missing)).toBeVisible()
      await expect(page.getByText('does not let the app use its storage')).toHaveCount(0)
      await expect(page.getByRole('alert')).toHaveCount(1)
      await page.unroute(FILE)
      await button(page, 'Try again').click()
      if (address.startsWith('/train')) {
        await expect(button(page, there)).toBeVisible()
        // A tap sooner than this is not meant.
        await page.waitForTimeout(450)
        await button(page, there).click()
        await expect(page.getByTestId('card')).toContainText(PT)
        await expect(page.getByTestId('card')).toContainText('yours')
      } else if (address.includes('view')) {
        await expect(page.locator('#case-PT')).toContainText(there)
        await expect(page.locator('#case-PT')).toContainText('yours')
      } else await expect(page.getByRole('textbox', { name: 'Your algorithm' })).toHaveValue(PT)
    })
  }

  test('the import page has its header, and compares only once everything is there', async ({ page }) => {
    // First while the file is on its way.
    await page.unroute(FILE)
    let answer = () => {}
    await page.route(FILE, async (route) => {
      await new Promise<void>((resolve) => (answer = resolve))
      await route.abort()
    })
    await page.goto('/learn/corner/3style/import?chapter=idea')
    await heading(page, 'Import comms: 3-style 3x3 corners')
    await expect(arrow(page)).toHaveAttribute('href', '/learn/corner/3style?view=algs&chapter=idea')
    await expect.poll(() => answer.length).toBe(1)
    answer()
    await expect(page.getByText(missing)).toBeVisible()
    await heading(page, 'Import comms: 3-style 3x3 corners')
    await isAccessible(page)
    await page.unroute(FILE)
    await button(page, 'Try again').click()
    await page.getByRole('textbox', { name: 'Paste your sheet' }).fill(`PT, ${PT} U U'`)
    // It replaces the own one, and is not a new one.
    await page.getByRole('radio', { name: 'Keep mine' }).check()
    await expect(button(page, 'Import 0 algorithms')).toBeDisabled()
  })
})

test('the import page has its header and the notice when the storage is blocked', { tag: '@phone' }, async ({ page }) => {
  await setUp(page)
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('blocked', 'SecurityError')
    }
  })
  await page.goto('/learn/edge/3style/import')
  await heading(page, 'Import comms: 3-style 3x3 edges')
  await expect(arrow(page)).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('does not let the app use its storage')
  await isAccessible(page)
})

test.describe('progress that cannot be saved', () => {
  const breakStorage = (page: Page) =>
    page.evaluate(() => {
      const put = IDBObjectStore.prototype.put
      Object.assign(window, { repair: () => Object.assign(IDBObjectStore.prototype, { put }) })
      IDBObjectStore.prototype.put = () => {
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
  const repairStorage = (page: Page) => page.evaluate(() => (window as unknown as { repair: () => void }).repair())
  const alert = (page: Page) => page.getByRole('alert')
  const saysSo = async (page: Page, text = 'This could not be saved. Try again.') => {
    await expect(alert(page)).toHaveText(text)
    await expect(alert(page)).toBeInViewport({ ratio: 1 })
  }

  test('a tick, and one that is taken back', async ({ page }) => {
    await setUp(page)
    await page.goto('/learn/path/corners?chapter=practice')
    await breakStorage(page)
    await button(page, "I've done it").click()
    await saysSo(page)
    await expect(page.getByText('0 of 2 done')).toBeVisible()
    await isAccessible(page)
    await button(page, "I've done it").click()
    await saysSo(page)
    await repairStorage(page)
    await button(page, "I've done it").click()
    await expect(page.getByText('1 of 2 done')).toBeVisible()
    await expect(alert(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Corners, eyes open' }).click()
    await breakStorage(page)
    await button(page, 'Not done yet').click()
    await saysSo(page)
    await expect(page.getByText('1 of 2 done')).toBeVisible()
  })

  test('one text at a time in the practice that "Next" opened, until a tick is saved', async ({ page }) => {
    await setUp(page)
    await page.goto('/learn/path/corners?chapter=practice')
    await link(page, 'Previous').click()
    await breakStorage(page)
    await link(page, 'Next').click()
    await expect(button(page, "I've done it")).toBeVisible()
    await saysSo(page)
    await button(page, "I've done it").click()
    // Next to the button, and not at the top any more.
    await expect(page.getByRole('listitem').filter({ hasText: 'Corners, eyes open' }).getByRole('alert')).toBeVisible()
    await saysSo(page)
    await repairStorage(page)
    await button(page, "I've done it").click()
    await expect(page.getByText('1 of 2 done')).toBeVisible()
    await expect(alert(page)).toHaveCount(0)
  })

  test('only the storage notice when the browser blocks the storage', async ({ page }) => {
    await setUp(page)
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('blocked', 'SecurityError')
      }
    })
    const isAlone = async () => {
      await expect(alert(page)).toContainText('does not let the app use its storage')
      await page.waitForTimeout(500)
      await expect(alert(page)).toHaveCount(1)
    }
    await page.goto('/learn/path/corners?chapter=practice')
    await isAlone()
    await button(page, "I've done it").click()
    await isAlone()
    await page.goto('/learn/edge/m2')
    await link(page, 'Next').click()
    await heading(page, 'Buffer and helper', 2)
    await isAlone()
  })

  for (const [language, undo, failed] of [
    ['en', 'Undo', 'This could not be saved. Try again.'],
    ['bg', 'Отмени', 'Не можа да се запази. Опитай пак.'],
  ]) {
    test(`"Undo" after closing the card on Home: ${language}`, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      await setUp(page, { language })
      await page.setViewportSize({ width: 360, height: 640 })
      await page.goto('/')
      const card = main(page).locator('a[href^="/learn/path/"]')
      await expect(card).toBeVisible()
      await card.locator('xpath=following-sibling::button').click()
      await expect(card).toHaveCount(0)
      await breakStorage(page)
      const message = page.getByRole('status').filter({ hasText: failed })
      for (let turn = 0; turn < 2; turn++) {
        await button(page, undo).click()
        await expect(message).toBeInViewport({ ratio: 1 })
        await expect(button(page, undo)).toBeVisible()
        await expect(alert(page)).toHaveCount(0)
      }
      await isAccessible(page)
      await repairStorage(page)
      await button(page, undo).click()
      await expect(card).toBeFocused()
      await expect(message).toHaveCount(0)
      expect(errors).toEqual([])
    })
  }

  test('a finished chapter: on the page that "Next" opened, until it is left', async ({ page }) => {
    await setUp(page)
    await page.goto('/learn/edge/m2')
    await expect(link(page, 'Next')).toBeVisible()
    await breakStorage(page)
    await link(page, 'Next').click()
    await heading(page, 'Buffer and helper', 2)
    await saysSo(page)
    await isAccessible(page)
    // The same page with another view is not left.
    await page.getByRole('link', { name: 'Algorithms', exact: true }).click()
    await expect(page.locator('#case-R')).toBeVisible()
    await saysSo(page)
    await page.getByRole('link', { name: 'Lesson', exact: true }).click()
    await link(page, 'Previous').click()
    await heading(page, 'How it works', 2)
    await expect(alert(page)).toHaveCount(0)
    await page.goBack()
    await heading(page, 'Buffer and helper', 2)
    await expect(alert(page)).toHaveCount(0)
    await repairStorage(page)
    await link(page, 'Next').click()
    await heading(page, 'Setup moves', 2)
    await expect(alert(page)).toHaveCount(0)
    await breakStorage(page)
    for (let chapter = 4; chapter <= 8; chapter++) {
      await link(page, 'Next').click()
      await expect(page.getByText(`Chapter ${chapter} of 8`)).toBeVisible()
      await saysSo(page)
    }
    await link(page, 'Finish').click()
    await heading(page, 'Learn')
    await saysSo(page)
  })

  test('a finished and a skipped step, in Bulgarian', async ({ page }) => {
    await setUp(page, { language: 'bg', theme: 'light' })
    const text = 'Не можа да се запази. Опитай пак.'
    await page.goto('/learn/path/letters')
    const next = main(page).locator('a[href^="/learn/path/notation"]')
    await expect(next).toBeVisible()
    await breakStorage(page)
    await next.click()
    await expect(page).toHaveURL(/path\/notation/)
    await saysSo(page, text)
    await isAccessible(page)
    // "Skip".
    await main(page).locator('a[href^="/learn/path/corners"]').first().click()
    await expect(page).toHaveURL(/path\/corners/)
    await saysSo(page, text)
    await page.goBack()
    await expect(page).toHaveURL(/path\/notation/)
    await expect(alert(page)).toHaveCount(0)
  })

  test('a finished solve, and no word about the place in one that is not finished', async ({ page }) => {
    await setUp(page)
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/learn/path/solves/1')
    await expect(button(page, 'Next')).toBeVisible()
    await breakStorage(page)
    await page.getByRole('group', { name: 'Parts of the solve' }).getByRole('button').last().click()
    const toEnd = async () => {
      while (await button(page, 'Next').count()) await button(page, 'Next').click()
      await expect(link(page, 'Go to solve 2')).toBeVisible()
    }
    await button(page, 'Next').click()
    await page.waitForTimeout(300)
    await expect(alert(page)).toHaveCount(0)
    await toEnd()
    await saysSo(page)
    await expect(link(page, 'Go to solve 2')).toBeInViewport({ ratio: 1 })
    await isAccessible(page)
    await repairStorage(page)
    await button(page, 'Back').click()
    await toEnd()
    await expect(alert(page)).toHaveCount(0)
  })

  test('closing the card on Home', async ({ page }) => {
    await setUp(page)
    await page.goto('/')
    const card = main(page).getByRole('link', { name: /Step \d of 8/ })
    await expect(card).toBeVisible()
    await breakStorage(page)
    await page.getByRole('button', { name: /^Close for good/ }).click()
    await saysSo(page)
    await expect(card).toBeVisible()
    await isAccessible(page)
    await repairStorage(page)
    await page.getByRole('button', { name: /^Close for good/ }).click()
    await expect(card).toHaveCount(0)
    await expect(alert(page)).toHaveCount(0)
  })
})

test.describe('an own algorithm that is not saved', () => {
  const LIST = '/learn/edge/op?view=algs&chapter=idea'
  const field = (page: Page) => page.getByRole('textbox', { name: 'Your algorithm' })
  const dialog = (page: Page) => page.getByRole('dialog', { name: 'Discard your changes?' })
  const open = async (page: Page) => {
    await page.locator('#case-L').click()
    await heading(page, 'Algorithm for L')
  }
  const WAYS = {
    'the arrow': (page: Page) => arrow(page).click(),
    "the phone's back button": (page: Page) => page.goBack(),
    'a tab of the navigation': (page: Page) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Train' }).click(),
  }

  for (const [name, leave] of Object.entries(WAYS)) {
    test(`is asked about once: ${name}`, async ({ page }) => {
      await setUp(page)
      await page.goto(LIST)
      await open(page)
      // Without a change there is no question.
      await field(page).fill('L')
      await field(page).fill('')
      await leave(page)
      await expect(field(page)).toHaveCount(0)
      await expect(dialog(page)).toHaveCount(0)

      await page.goto(LIST)
      await open(page)
      await field(page).fill('L Lw2')
      await leave(page)
      await expect(dialog(page)).toContainText('The changes to L are not saved yet.')
      await isAccessible(page)
      await button(page, 'Keep editing').click()
      await page.waitForTimeout(1300)
      await expect(dialog(page)).toHaveCount(0)
      await expect(field(page)).toHaveValue('L Lw2')
      await leave(page)
      await button(page, 'Discard').click()
      await expect(field(page)).toHaveCount(0)
      await page.waitForTimeout(1300)
      await expect(dialog(page)).toHaveCount(0)
      await expect(page).toHaveURL(name.startsWith('a tab') ? '/train' : LIST)
    })
  }

  test('not after "Save", "Cancel" and "Use the algorithm from the app"', { tag: '@phone' }, async ({ page }) => {
    await setUp(page)
    await page.goto(LIST)
    const item = page.locator('#case-L')
    for (const [text, use, isOwn] of [
      ['L Lw2', () => link(page, 'Cancel').click(), false],
      ['L Lw2', () => button(page, 'Save').click(), true],
      ["L Lw2 U U'", () => link(page, 'Cancel').click(), true],
      ["L Lw2 U U'", () => button(page, 'Use the algorithm from the app').click(), false],
    ] as const) {
      await open(page)
      await field(page).fill(text)
      await use()
      await expect(item).toBeFocused()
      await expect(item.getByText('yours')).toHaveCount(isOwn ? 1 : 0)
      await expect(dialog(page)).toHaveCount(0)
    }
  })

  test('stays when another one arrives by sync', { tag: '@phone' }, async ({ page, context }) => {
    await setUp(page)
    await page.goto('/learn/edge/op/L')
    await field(page).fill('L Lw')
    const other = await context.newPage()
    await setUp(other)
    await other.goto('/learn/edge/op/L')
    await field(other).fill('L Lw2')
    await button(other, 'Save').click()
    await expect(other).toHaveURL(/view=algs/)
    await expect(button(page, 'Use the algorithm from the app')).toBeVisible()
    await expect(field(page)).toHaveValue('L Lw')
    await arrow(page).click()
    await button(page, 'Keep editing').click()
    await expect(dialog(page)).toHaveCount(0)
    // The same as the saved one, only written another way, is no change.
    await field(page).fill('L Lw2')
    await arrow(page).click()
    await expect(field(page)).toHaveCount(0)
    await expect(dialog(page)).toHaveCount(0)
  })

  for (const delay of [0, null]) {
    test(`in a browser that does not say what is in its history: ${delay === null ? 'the page is gone' : 'the page is there'}`, { tag: '@phone' }, async ({ page }) => {
      await setUp(page)
      await page.goto(LIST)
      await open(page)
      await field(page).fill('L Lw2')
      await page.evaluate((wait) => {
        Object.defineProperty(window, 'navigation', { value: undefined, configurable: true })
        const go = history.go.bind(history)
        history.go = (steps) => void (wait !== null && setTimeout(() => go(steps), wait))
      }, delay)
      await arrow(page).click()
      await button(page, 'Keep editing').click()
      await page.waitForTimeout(1500)
      await expect(dialog(page)).toHaveCount(0)
      await expect(field(page)).toHaveValue('L Lw2')
      await arrow(page).click()
      await button(page, 'Discard').click()
      await expect(page).toHaveURL(LIST)
      await page.waitForTimeout(1500)
      await expect(dialog(page)).toHaveCount(0)
    })
  }
})
