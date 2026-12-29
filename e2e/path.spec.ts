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
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
const link = (page: Page, name: string | RegExp) => page.getByRole('main').getByRole('link', { name, exact: true })
const card = (page: Page) => page.getByRole('main').getByRole('link', { name: /Step \d of 8/ })
const stage = (page: Page, name: string) => page.getByRole('button', { name, exact: false })
const tick = (page: Page) => page.getByRole('button', { name: "I've done it" })
const scrambler = (page: Page) => page.getByRole('link', { name: 'Open the scrambler' })
const back = (page: Page) => page.getByRole('link', { name: 'Back', exact: true })
const title = (page: Page, name: string) => expect(page.getByRole('heading', { name, level: 1 })).toBeFocused()
const step = (page: Page, name: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: name })
const home = async (page: Page) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Add words' })).toBeVisible()
}
/** As an earlier version of the app stored it. */
const store = async (page: Page, ids: string[]) => {
  await home(page)
  await page.evaluate(
    (all) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('blind-learner')
        opening.onerror = () => reject(opening.error)
        opening.onsuccess = () => {
          const writing = opening.result.transaction('records', 'readwrite')
          for (const id of all) writing.objectStore('records').put({ kind: 'lesson', id, data: true, deleted: false, updatedAt: 1, dirty: 1 })
          writing.oncomplete = () => {
            opening.result.close()
            resolve()
          }
          writing.onerror = () => reject(writing.error)
        }
      }),
    ids,
  )
}

test('from Home to the end of the path, only with "Next"', async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/')
  await expect(card(page)).toHaveText('New to blind solving?Step 1 of 8: Start hereThe way to your first blind solve')
  await card(page).click()
  await title(page, 'Start here')
  await expect(page.getByText('Step 1 of 8')).toBeVisible()
  await link(page, 'Next: Letters').click()
  await title(page, 'Letters')
  await link(page, 'Next: Notation').click()
  await title(page, 'Notation')
  await link(page, 'Skip').click()
  for (const [name, count, next] of [['OP corners', 7, 'OP edges'], ['OP edges', 9, 'Example solves']] as const) {
    await title(page, name)
    for (let chapter = 1; chapter < count; chapter++) {
      await expect(page.getByText(`Chapter ${chapter} of ${count}`)).toBeVisible()
      await link(page, 'Next').click()
    }
    await expect(page.getByRole('heading', { name: 'Practice', level: 2 })).toBeFocused()
    await expect(page.getByText('You can also go on and practise later.')).toBeVisible()
    await link(page, `Next: ${next}`).click()
  }
  await title(page, 'Example solves')
  await home(page)
  await expect(card(page)).toContainText('ContinueStep 6 of 8: Example solves')
  await card(page).click()
  await link(page, 'Next: Getting your first solve').click()
  await title(page, 'Getting your first solve')
  await link(page, 'Next').click()
  await link(page, "Next: What's next").click()
  await title(page, "What's next")
  await link(page, 'Finish').click()

  // What was left open can be found again.
  await expect(page).toHaveURL('/learn')
  await expect(step(page, 'Notation')).toContainText('Done')
  await expect(step(page, 'OP corners')).toContainText('Practice: 0 of 2 doneOpen')
  await expect(step(page, 'Example solves')).toContainText('Open')
  await expect(step(page, "What's next")).toContainText('Done')
  // The first solve is not done yet, and the card leads back to it.
  await expect(step(page, 'Getting your first solve').getByRole('link')).toHaveAttribute('aria-current', 'step')
  await home(page)
  await expect(card(page)).toHaveText('ContinueStep 7 of 8: Getting your first solvePractice')
  await card(page).click()
  await tick(page).click()
  await expect(page.getByText('1 of 2 done')).toBeVisible()
  await tick(page).click()
  await expect(page.getByText('Both done.')).toBeVisible()
  await home(page)
  await expect(link(page, /^Letter pairs filled/)).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await page.goto('/learn/path/first?chapter=practice&stage=whole')
  await page.getByRole('button', { name: 'Not done yet' }).click()
  await expect(page.getByText('1 of 2 done')).toBeVisible()
  await home(page)
  await expect(card(page)).toContainText('Step 7 of 8')
  await page.goto('/learn')
  await step(page, 'OP corners').getByRole('link').click()
  await expect(page).toHaveURL('/learn/path/corners?chapter=practice')
})

test('the card opens the chapter where the learner stopped, also after a reload, and can be closed for good', async ({ page }) => {
  await page.goto('/learn/path/notation')
  await link(page, 'Skip').click()
  await title(page, 'OP corners')
  await link(page, 'Next').click()
  await link(page, 'Next').click()
  await expect(page.getByRole('heading', { name: 'Setup moves', level: 2 })).toBeVisible()
  await home(page)
  await expect(card(page)).toHaveText('ContinueStep 4 of 8: OP cornersSetup moves')
  await card(page).click()
  await expect(page).toHaveURL('/learn/path/corners?chapter=setups')
  await page.reload()
  await expect(page.getByText('Step 4 of 8')).toBeVisible()
  await expect(page.getByText('Chapter 3 of 7')).toBeVisible()
  await page.goBack()
  await expect(card(page)).toBeVisible()
  await page.goto('/learn')
  await expect(step(page, 'OP corners')).toContainText('In progress · 33%')
  await expect(step(page, 'OP corners').getByRole('link')).toHaveAttribute('aria-current', 'step')

  await home(page)
  await page.getByRole('button', { name: /^Close for good/ }).click()
  await expect(card(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await home(page)
  await expect(link(page, /^Letter pairs filled/)).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await expect(page.getByText(CLOSED)).toHaveCount(0)
  await page.goto('/learn')
  await expect(step(page, 'OP corners').getByRole('link')).toHaveAttribute('aria-current', 'step')
})

const CLOSED = 'You can find the steps in Learn.'

test('closing the card can be undone, until the message is dismissed or Home is left', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const filled = link(page, /^Letter pairs filled/)
  const close = page.getByRole('button', { name: /^Close for good/ })
  const undo = page.getByRole('button', { name: 'Undo' })
  const addWords = link(page, 'Add words')
  const colour = () => addWords.evaluate((element) => getComputedStyle(element).backgroundColor)
  await home(page)
  await expect(card(page)).toBeVisible()
  await expect(filled).toHaveCount(0)
  expect(await colour()).toBe('rgba(0, 0, 0, 0)')

  await close.click()
  await expect(page.getByText(CLOSED)).toBeVisible()
  await expect(filled).toBeVisible()
  expect(await colour()).not.toBe('rgba(0, 0, 0, 0)')
  expect(await fits(page)).toBe(true)
  await isAccessible(page)
  // It covers nothing.
  const message = (await undo.locator('..').boundingBox())!
  const heading = (await page.getByRole('heading', { name: 'Letter pairs' }).boundingBox())!
  expect(message.y + message.height).toBeLessThanOrEqual(heading.y)
  await undo.click()
  await expect(card(page)).toBeFocused()
  await expect(page.getByText(CLOSED)).toHaveCount(0)
  await expect(filled).toHaveCount(0)
  await page.reload()
  await expect(card(page)).toBeVisible()

  await close.click()
  await page.getByRole('button', { name: 'Dismiss' }).click()
  await expect(page.getByText(CLOSED)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(card(page)).toHaveCount(0)
})

test('leaving Home takes the message away, and the card stays closed', async ({ page }) => {
  await home(page)
  await page.getByRole('button', { name: /^Close for good/ }).click()
  await expect(page.getByText(CLOSED)).toBeVisible()
  await page.getByRole('link', { name: 'Learn', exact: true }).click()
  await title(page, 'Learn')
  await page.goBack()
  await expect(link(page, /^Letter pairs filled/)).toBeVisible()
  await expect(page.getByText(CLOSED)).toHaveCount(0)
  await expect(card(page)).toHaveCount(0)
})

test('the box with the filled pairs never flashes next to the card, and comes with the first word', async ({ page }) => {
  await page.addInitScript(() => {
    const seen = window as unknown as { sawBox: boolean }
    seen.sawBox = false
    new MutationObserver(() => {
      if (document.body?.textContent?.includes('Letter pairs filled')) seen.sawBox = true
    }).observe(document, { childList: true, subtree: true })
  })
  await home(page)
  await expect(card(page)).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { sawBox: boolean }).sawBox)).toBe(false)
  await page.goto('/pairs/AB')
  await page.getByLabel('Word', { exact: true }).fill('abbey')
  await page.getByRole('button', { name: 'Save' }).click()
  // Shown once it is stored.
  await expect(page.getByText('1 / 552')).toBeVisible()
  await page.goto('/')
  await expect(link(page, /^Letter pairs filled/)).toBeVisible()
  await expect(card(page)).toBeVisible()
  await expect(link(page, 'Start review')).toBeVisible()
})

test('looking something up, or a peek at the last step, does not move the card', async ({ page }) => {
  await page.goto('/learn/edge/op')
  await link(page, 'Next').click()
  await expect(page.getByText('Chapter 2 of 8')).toBeVisible()
  await page.getByRole('link', { name: 'Back', exact: true }).click()
  // Shown once it is stored.
  await expect(step(page, 'OP edges')).toContainText('In progress')
  await home(page)
  await expect(card(page)).toContainText('Step 1 of 8: Start here')
  await page.goto('/learn/path/next')
  await link(page, 'Finish').click()
  await expect(step(page, "What's next")).toContainText('Done')
  await home(page)
  await expect(card(page)).toContainText('Step 1 of 8: Start here')
  await page.goto('/learn/path/edges?chapter=practice')
  await link(page, 'Next: OP corners').click()
  await title(page, 'OP corners')
  await home(page)
  await expect(card(page)).toContainText('Step 4 of 8: OP corners')
})

test('an algorithm opened from a lesson of the path leads back into the path', async ({ page }) => {
  await page.goto('/learn/path/edges?chapter=setups')
  await page.getByRole('link', { name: 'Algorithms', exact: true }).click()
  await page.locator('#case-D').click()
  await expect(page).toHaveURL('/learn/path/edges/D?chapter=setups')
  await page.reload()
  await back(page).click()
  await expect(page.locator('#case-D')).toBeFocused()
  await page.getByRole('link', { name: 'Lesson', exact: true }).click()
  await expect(page.getByText('Step 5 of 8')).toBeVisible()
  await expect(page.getByText('Chapter 3 of 9')).toBeVisible()

  // "Change letters" comes back to the step too. There are no links to lessons on other pieces.
  await page.goto('/learn/path/letters')
  await expect(link(page, 'Wings')).toHaveCount(0)
  await link(page, 'Change letters').click()
  await expect(page).not.toHaveURL('/learn/path/letters')
  await back(page).click()
  await expect(page).toHaveURL('/learn/path/letters')
  // Opened from elsewhere, the page of the letters is as before.
  await page.goto('/learn/letters')
  await expect(page.getByRole('heading', { name: 'The standard letters' })).toBeVisible()
  await expect(link(page, 'Next: Notation')).toHaveCount(0)
  await expect(link(page, 'Wings')).toBeVisible()
})

test('the practice: scrambler and back, tick and undo', async ({ page }) => {
  await page.goto('/learn/path/corners?chapter=practice')
  await expect(stage(page, 'Corners, eyes open')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('0 of 2 done')).toBeVisible()
  await scrambler(page).click()
  await expect(page.getByRole('radio', { name: '3x3 corners' })).toBeChecked()
  // Also after a look at the earlier scrambles.
  await page.getByRole('link', { name: 'Previous scrambles' }).click()
  await back(page).click()
  await page.getByRole('link', { name: 'Back to practice' }).click()
  await expect(page).toHaveURL('/learn/path/corners?chapter=practice')

  await tick(page).click()
  await expect(stage(page, 'Corners, blindfolded')).toBeFocused()
  await expect(stage(page, 'Corners, blindfolded')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('1 of 2 done')).toBeVisible()
  // Another stage, and back to exactly that one.
  await stage(page, 'Corners, eyes open').click()
  await scrambler(page).click()
  await page.getByRole('link', { name: 'Back to practice' }).click()
  await expect(stage(page, 'Corners, eyes open')).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('button', { name: 'Not done yet' }).click()
  await expect(page.getByText('0 of 2 done')).toBeVisible()
  await expect(tick(page)).toBeFocused()
  await tick(page).click()
  await expect(page.getByText('1 of 2 done')).toBeVisible()
  await tick(page).click()
  await expect(page.getByText('Both done.')).toBeVisible()
  await expect(tick(page)).toHaveCount(0)

  await page.goto('/learn/path/edges?chapter=practice')
  await scrambler(page).click()
  await expect(page.getByRole('radio', { name: '3x3 edges' })).toBeChecked()
  await page.goto('/learn/path/first?chapter=practice&stage=wholeBlind')
  await scrambler(page).click()
  await expect(page.getByRole('radio', { name: '3BLD' })).toBeChecked()
})

test('progress and addresses from before the path', async ({ page }) => {
  await store(page, ['start/idea', 'start/memo', 'start/stage-edges', 'start/stage-edgesBlind', 'start/stage-corners', 'solves/1'])
  await home(page)
  await expect(card(page)).toContainText('Step 6 of 8: Example solves')
  await page.goto('/learn')
  await expect(step(page, 'Start here')).toContainText('Done')
  await expect(step(page, 'OP corners')).toContainText('Practice: 2 of 2 done')
  await expect(step(page, 'Example solves')).toContainText('1 of 10 finished')
  for (const [old, address, name] of [
    ['/learn/start', '/learn/path/start', 'Start here'],
    ['/learn/start?chapter=memo', '/learn/path/corners?chapter=memo', 'OP corners'],
    ['/learn/corner/op?chapter=parity', '/learn/edge/op?chapter=parity', 'Old Pochmann: 3x3 edges'],
    ['/learn/path/corners?chapter=parity', '/learn/path/edges?chapter=parity', 'OP edges'],
    ['/learn/start?chapter=first&stage=corners', '/learn/path/corners?chapter=practice&stage=cornersOpen', 'OP corners'],
    ['/learn/start?chapter=first', '/learn/path/first?chapter=practice', 'Getting your first solve'],
    ['/learn/start?chapter=fails', '/learn/path/first?chapter=fails', 'Getting your first solve'],
    ['/learn/start?chapter=next', '/learn/path/next?chapter=next', "What's next"],
    ['/learn/solves', '/learn/path/solves', 'Example solves'],
    ['/learn/path', '/learn', 'Learn'],
    ['/learn/path/nothing', '/learn/path/nothing', 'Page not found'],
    ['/learn/path/start/C', '/learn/path/start/C', 'Page not found'],
  ]) {
    await page.goto(old)
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
    await expect(page).toHaveURL(address)
  }
})

test('no card for people who closed the old one, or who had already solved a cube blindfolded', async ({ page }) => {
  await store(page, ['start/stage-wholeBlind'])
  await home(page)
  await expect(card(page)).toHaveCount(0)
})

test('MBLD between the scrambler and the way back to the practice', async ({ page }) => {
  await page.goto('/learn/path/corners?chapter=practice&stage=cornersBlind')
  await scrambler(page).click()
  const toStage = page.getByRole('link', { name: 'Back to practice' })
  await expect(toStage).toBeVisible()
  await page.getByRole('link', { name: 'MBLD' }).click()
  await expect(page).toHaveURL('/scramble/mbld')
  await back(page).click()
  await toStage.click()
  await expect(page).toHaveURL('/learn/path/corners?chapter=practice&stage=cornersBlind')
  await expect(stage(page, 'Corners, blindfolded')).toHaveAttribute('aria-expanded', 'true')

  // With the browser's back button the scrambler opens MBLD again, and still knows the practice.
  await scrambler(page).click()
  await page.getByRole('link', { name: 'MBLD' }).click()
  // The address changes first. The focus comes after the page has stored that MBLD is open.
  await expect(page.getByRole('heading', { name: 'MBLD' })).toBeFocused()
  await page.goBack()
  await expect(page).toHaveURL('/scramble/mbld')
  await back(page).click()
  await expect(toStage).toBeVisible()
})

test('a lesson opened from the path leads back to it, also after other chapters and algs', async ({ page }) => {
  await page.goto('/learn/path/first?chapter=fails')
  const lesson = page.getByRole('link', { name: 'Lesson: parity' })
  const atFails = async () => {
    await expect(page).toHaveURL('/learn/path/first?chapter=fails')
    await expect(page.getByRole('heading', { name: 'When a solve fails', level: 2 })).toBeVisible()
  }
  await lesson.click()
  await expect(page).toHaveURL('/learn/edge/op?chapter=parity')
  await back(page).click()
  await atFails()

  await lesson.click()
  // To look something up: neither practice nor the path.
  await expect(page.getByText('Chapter 7 of 8')).toBeVisible()
  await page.getByRole('link', { name: 'Next', exact: true }).click()
  await expect(page.getByText('Chapter 8 of 8')).toBeVisible()
  await expect(page.getByText(/^Step \d of 8$/)).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Finish' })).toBeVisible()
  await page.getByRole('link', { name: 'Previous', exact: true }).click()
  await expect(page).not.toHaveURL(/chapter=solve/)
  await page.getByLabel('Chapters').selectOption({ index: 0 })
  await page.getByRole('link', { name: 'Letters', exact: true }).click()
  await back(page).click()
  await page.getByRole('link', { name: 'Algorithms', exact: true }).click()
  await page.locator('#case-D').click()
  await expect(page).toHaveURL(/edge\/op\/D/)
  await back(page).click()
  await expect(page.locator('#case-D')).toBeFocused()
  await back(page).click()
  await atFails()

  // Not opened from the path: to Learn, as always.
  await page.goto('/learn')
  await page.goto('/learn/edge/op?chapter=solve')
  await back(page).click()
  await expect(page).toHaveURL('/learn')
})

test("the tips for OP are the first improvement in What's next, and lead back there", async ({ page }) => {
  await page.goto('/learn/path/next')
  const links = page.getByRole('article').getByRole('link')
  await expect(links.nth(1)).toHaveText('Tips: OP corners')
  await expect(links.nth(2)).toHaveText('Tips: OP edges')
  await expect(links.nth(3)).toHaveText('Lesson: M2 edges')
  for (const [name, address, tip] of [['Tips: OP corners', '/learn/corner/op?view=tips', 'Two twisted corners'], ['Tips: OP edges', '/learn/edge/op?view=tips', 'No parity algorithm']]) {
    await link(page, name).click()
    await expect(page).toHaveURL(address)
    await expect(page.getByRole('heading', { name: tip, level: 2 })).toBeVisible()
    // Also after a look at the lesson.
    await page.getByRole('link', { name: 'Lesson', exact: true }).click()
    await page.getByRole('link', { name: 'Tips & tricks', exact: true }).click()
    await back(page).click()
    await expect(page).toHaveURL('/learn/path/next')
    await title(page, "What's next")
  }
  // The scramble of the parity chapter, without the algorithm.
  await link(page, 'Tips: OP edges').click()
  await expect(page.locator('dl')).toContainText('UG OE JS LH IN')
  await expect(page.getByText('Then the parity algorithm')).toHaveCount(0)
  await page.goto('/learn/edge/op?chapter=parity')
  await expect(page.getByText('Then the parity algorithm')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Advanced' })).toHaveCount(0)
})

test('words of the user, and none for changed letters', async ({ page }) => {
  await page.goto('/pairs/IV')
  await page.getByLabel('Word', { exact: true }).fill('ivory')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('link', { name: /^IV ?: ?ivory$/ })).toBeVisible()
  await page.goto('/learn/path/corners?chapter=memo')
  const words = page.locator('dl')
  await expect(words).toContainText('IVivoryyour word')
  // Z instead of X.
  await expect(words).toContainText('ZLMake your own word')
  await expect(words).toContainText('JQjack and queen')
  await page.goto('/learn/path/edges?chapter=memo')
  await expect(words).toContainText('ZQMake your own sound or word')
})

test('lines between the parts of a chapter are seen and not read out', async ({ page }) => {
  for (const address of ['/learn/path/corners?chapter=setups', '/learn/edge/m2?chapter=slice', '/learn/multiblind?chapter=palace']) {
    await page.goto(address)
    await expect(page.locator('article hr').first()).toBeVisible()
    await expect(page.getByRole('separator')).toHaveCount(0)
  }
})

test('when a solve fails: pictures and causes, with the keyboard, offline, on a small phone', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.goto('/learn/path/first?chapter=fails')
  const pictures = page.getByRole('main').getByRole('button')
  await expect(pictures).toHaveCount(8)
  const twist = page.getByRole('button', { name: 'Two corners twisted in place' })
  await twist.focus()
  await page.keyboard.press('Enter')
  const details = page.getByRole('region', { name: 'Two corners twisted in place' })
  await expect(details).toContainText('such as M instead of J')
  await expect(details.getByRole('img', { name: 'An example. The wrong pieces are UBR, UFR.' })).toBeVisible()
  // Below its own row, over the whole width.
  const [button, text] = [(await twist.boundingBox())!, (await details.boundingBox())!]
  expect(text.y).toBeGreaterThanOrEqual(button.y + button.height)
  expect(text.width).toBeGreaterThan(300)
  expect(await fits(page)).toBe(true)
  await isAccessible(page)
  await page.keyboard.press('Enter')
  await expect(details).toHaveCount(0)
})
