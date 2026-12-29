import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device')) {
      localStorage.setItem('blind-learner:device', '{"language":"en","theme":"dark","setupDone":true}')
      localStorage.setItem('blind-learner:settings', '{"letters":"ABCDEFGHIJKLMNOPQRSTUVWZ"}')
    }
  })
})
const J_PERM = "R U R' F' R U R' U' R' F R2 U' R' U'"
const method = (page: Page) => page.getByRole('link', { name: /^M2/ })
const setup = (page: Page, position: string) => page.getByRole('main').getByRole('link', { name: position })
const field = (page: Page) => page.getByRole('textbox', { name: 'Your algorithm' })
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

test('read a lesson, stop halfway, and finish it', async ({ page }) => {
  const showAll = () => page.getByRole('radio', { name: 'All methods' }).check()
  await page.goto('/learn')
  await expect(page.getByText('M2')).toHaveCount(0)
  await showAll()
  await expect(method(page)).toContainText('Not started')
  // OP is in the path above, and only there.
  await expect(page.getByRole('link', { name: /Old Pochmann/ })).toHaveCount(0)
  await method(page).click()
  await expect(page.getByText('Chapter 1 of 8')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Previous' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Buffer and helper', level: 2 })).toBeFocused()
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { name: 'Setup moves', level: 2 })).toBeInViewport()

  await page.getByRole('link', { name: 'Back' }).click()
  await showAll()
  await expect(method(page)).toContainText('In progress · 25%')
  await page.reload()
  await showAll()
  await method(page).click()
  await expect(page.getByText('Chapter 3 of 8')).toBeVisible()

  await page.getByRole('combobox', { name: 'Chapters' }).selectOption({ label: '7. Parity' })
  await expect(page.getByText('Then the parity algorithm')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Advanced' })).toHaveCount(0)
  await page.goBack()
  for (const chapter of [4, 5, 6, 7, 8]) {
    await page.getByRole('link', { name: 'Next' }).click()
    await expect(page.getByText(`Chapter ${chapter} of 8`)).toBeVisible()
  }
  await page.getByRole('link', { name: 'Finish' }).click()
  await showAll()
  await expect(method(page)).toContainText('Completed')
})

test('lessons and algs use the letters of the user', async ({ page }) => {
  await page.goto('/learn/edge/op?chapter=tracing')
  const memo = page.getByText('DP SH KI LN ZQ').filter({ visible: true })
  // Only the scramble is there until the last step. The memo of the corners is not there at all.
  await expect(page.locator('dl')).toHaveText("ScrambleR2 F2 U L2 F2 D' L2 U' B2 D2 U' R' D2 B' F' R2 D' F L' R' U'")
  await expect(memo).toHaveCount(0)
  for (let step = 2; step <= 11; step++) await page.getByRole('button', { name: 'Next' }).click()
  await expect(memo).toBeVisible()
  await page.goto('/learn/edge/op?chapter=parity')
  await expect(page.locator('dl')).toContainText('FL MZ NO K')
  await page.goto('/learn/edge/op?view=algs')
  await expect(setup(page, 'DL')).toHaveText(/^Z/)
  await setup(page, 'DL').click()
  await expect(page.getByRole('heading', { name: 'Algorithm for Z', level: 1 })).toBeFocused()
})

test('save an own alg, and go back to the one from the app', async ({ page }) => {
  await page.goto('/learn/edge/op?view=algs')
  await setup(page, 'UF').click()
  const save = page.getByRole('button', { name: 'Save' })
  await expect(save).toBeDisabled()
  await field(page).fill("L' x9")
  await expect(page.getByText('The number after a move can only be 2 or 3.')).toBeVisible()
  await field(page).fill("L'")
  await expect(page.getByText('This does not solve C, or it moves something else.')).toBeVisible()
  await expect(save).toBeDisabled()
  await isAccessible(page)
  await field(page).fill('Lw2 D L2')
  await expect(page.getByText('This is the algorithm from the app.')).toBeVisible()
  await expect(save).toBeDisabled()
  await field(page).fill(J_PERM)
  await expect(page.getByText('Solves C exactly.')).toBeVisible()
  await save.click()
  // The list is still at the same place.
  await expect(setup(page, 'UF')).toBeFocused()
  await expect(setup(page, 'UF')).toContainText(`${J_PERM}yours`)

  await page.reload()
  await setup(page, 'UF').click()
  await expect(field(page)).toHaveValue(J_PERM)
  await page.getByRole('button', { name: 'Use the algorithm from the app' }).click()
  await expect(setup(page, 'UF')).toContainText('Lw2 D L2')
  await expect(page.getByText('yours', { exact: true })).toHaveCount(0)
})

test('a setup is enough, and brackets work', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/learn/corner/op/V')
  await expect(page.getByText('No setup')).toBeVisible()
  await page.goto('/learn/edge/op/L')
  await field(page).fill("[U2: L']")
  await expect(page.getByText(/^This does not solve L/)).toBeVisible()
  await field(page).fill("L D D'")
  await expect(page.getByText(/^This does not solve L/)).toBeVisible()
  await field(page).fill("D D' L'")
  await expect(page.getByText('Solves L exactly, as a setup for the T-perm.')).toBeVisible()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(setup(page, 'FL')).toContainText("D D' L'")
})

test('algs typed without spaces fit on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
  await page.goto('/learn/edge/op/C')
  await field(page).fill(J_PERM.replaceAll(' ', ''))
  expect(await fits()).toBe(true)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(setup(page, 'UF')).toContainText(J_PERM)
  expect(await fits()).toBe(true)
  await setup(page, 'UF').click()
  await expect(field(page)).toHaveValue(J_PERM)
  // Even a text without any spaces breaks.
  await page.locator('main .font-mono[translate=no]').first().evaluate((alg) => (alg.textContent = 'RU'.repeat(100)))
  expect(await fits()).toBe(true)
})

test('the chapter stays open while looking at algs and tips', async ({ page }) => {
  await page.goto('/learn/edge/op?chapter=breaks')
  const views = page.getByRole('navigation', { name: 'Parts of this lesson' })
  await views.getByRole('link', { name: 'Tips & tricks' }).click()
  await expect(page.getByRole('heading', { name: 'No parity algorithm' })).toBeVisible()
  await views.getByRole('link', { name: 'Algorithms' }).click()
  await setup(page, 'FL').click()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(setup(page, 'FL')).toBeFocused()
  await views.getByRole('link', { name: 'Lesson' }).click()
  await expect(page.getByText('Chapter 6 of 8')).toBeVisible()
})

test('the letter picture: tap, turn and use the arrow keys', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/learn/wing/r2?chapter=letters')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.reload()
  const cube = page.getByRole('radiogroup', { name: 'Letters on the cube' })
  const large = cube.locator('svg')
  const flat = page.getByRole('main').locator('svg[viewBox^="-3 "]')
  const chosen = (text: string) => expect(cube.getByRole('radio', { name: text })).toBeChecked()
  const letter = (picture: typeof large, text: string) => picture.locator('g', { hasText: text })
  // A 4x4 first.
  await expect(page.getByRole('radio', { name: '4x4' })).toBeChecked()
  await expect(flat.locator('[data-place]')).toHaveCount(96)
  await page.getByRole('radio', { name: '5x5' }).check()
  await expect(flat.locator('[data-place]')).toHaveCount(150)
  await chosen('Wing UBr: A on the white sticker. The blue sticker has no letter.')

  await letter(large, 'J').click()
  await chosen('Wing FRd: J on the green sticker. The red sticker has no letter.')
  await expect(large.locator('.stroke-accent')).toHaveCount(2)
  await expect(flat.locator('.stroke-accent')).toHaveCount(2)
  // A grey sticker: the nearest letter, here the one to its left.
  await large.locator('[data-place="56"]').click()
  await chosen('Wing FLu: L on')

  // The side of V without a letter, on R: the cube does not turn away from it.
  await large.locator('[data-place="98"]').click()
  await chosen('Wing DRb: V on')
  await expect(large.locator('[data-place="98"] .stroke-accent')).toBeVisible()
  await letter(large, 'L').click()

  await page.keyboard.press('ArrowRight')
  await chosen('Wing RUb: M on')
  await page.getByRole('button', { name: 'Show the back' }).click()
  await expect(letter(large, 'Z')).toBeVisible()
  // Another face on the map turns the cube; a sticker with a letter is chosen too.
  await flat.locator('[data-place="12"]').click()
  await expect(letter(large, 'A')).toBeVisible()
  await chosen('Wing RUb: M on')
  await letter(flat, 'Z').click()
  await expect(letter(large, 'Z')).toBeVisible()
  await chosen('Wing DLf: Z on the yellow sticker')

  await page.getByText('Letters of every face as text').click()
  await expect(page.getByText('U V W Z', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await isAccessible(page)
})

test('the flat letter picture of a 3x3 lesson: tap and arrow keys, offline, on a small phone', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/learn/edge/m2?chapter=letters')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.reload()
  const cube = page.getByRole('radiogroup', { name: 'Letters on the cube' })
  const chosen = (text: string) => expect(cube.getByRole('radio', { name: text })).toBeChecked()
  await expect(page.getByRole('main').locator('svg[viewBox]').filter({ has: page.locator('[data-place]') })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Show the back' })).toHaveCount(0)
  await chosen('Edge DF: U on the yellow sticker, K on the green sticker.')
  await cube.locator('g', { hasText: 'Z' }).click()
  await chosen('Edge DL: Z on the yellow sticker, G on the orange sticker.')
  await expect(cube.locator('.stroke-accent')).toHaveCount(2)
  await page.keyboard.press('ArrowLeft')
  await chosen('Edge DB: W on the yellow sticker, S on the blue sticker.')
  const letter = await cube.locator('svg text').first().evaluate((text: SVGTextElement) => text.getScreenCTM()!.a * 20)
  expect(letter).toBeGreaterThan(13)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await isAccessible(page)
  await page.goto('/learn/corner/op?chapter=letters')
  await chosen('Corner UBL: E on the orange sticker')
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'))
  await isAccessible(page)
})

test('alg pictures in a lesson and on the page of an alg', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const pictures = page.getByRole('group', { name: 'What the algorithm does on the cube' })
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
  await page.goto('/learn/edge/op?view=algs')
  await expect(setup(page, 'FL')).toBeVisible()
  await expect(pictures).toHaveCount(0)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)

  // The first one of the chapter is open.
  await page.goto('/learn/edge/m2?chapter=slice')
  await expect(pictures).toHaveCount(1)
  await expect(pictures.getByRole('figure')).toHaveCount(2)
  await page.getByRole('button', { name: 'Show on the cube' }).first().click()
  await expect(pictures).toHaveCount(2)
  expect(await fits()).toBe(true)
  await isAccessible(page)

  await page.goto('/learn/edge/op/L')
  await expect(pictures.getByRole('figure')).toHaveCount(4)
  const [first, second, third] = await Promise.all([0, 1, 2].map((index) => pictures.getByRole('figure').nth(index).boundingBox()))
  expect(second!.y).toBe(first!.y)
  expect(third!.y).toBeGreaterThan(first!.y)
  expect(await fits()).toBe(true)
  await isAccessible(page)

  // One step at a time, also with the keyboard.
  await page.goto('/learn/edge/3style/BF')
  const next = pictures.getByRole('button', { name: 'Next' })
  await next.focus()
  for (let step = 2; step <= 5; step++) {
    await page.keyboard.press('Enter')
    await expect(pictures.getByText(`Step ${step} of 5`)).toBeVisible()
  }
  await page.keyboard.press('Enter')
  await expect(next).toBeFocused()
  await expect(pictures.getByText('Undo B')).toBeVisible()
  expect(await fits()).toBe(true)
  await isAccessible(page)

  // An own alg without brackets: before and after.
  await field(page).fill("U' R' E R U R' E' R")
  await page.getByRole('button', { name: 'Save' }).click()
  await setup(page, 'UR LF').click()
  await expect(page.getByRole('heading', { name: 'Your algorithm on the cube' })).toBeVisible()
  await expect(pictures.getByRole('figure')).toHaveCount(2)

  // The alg changes to one with fewer steps while the last one is shown: in this tab, and in another one.
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  for (const isOtherTab of [false, true]) {
    await field(page).fill("U U' [U', R' E R]")
    await page.getByRole('button', { name: 'Save' }).click()
    await setup(page, 'UR LF').click()
    for (let step = 2; step <= 6; step++) await next.click()
    await expect(pictures.getByText('Step 6 of 6')).toBeVisible()
    const tab = isOtherTab ? await context.newPage() : page
    if (isOtherTab) await tab.goto('/learn/edge/3style/BF')
    await tab.getByRole('button', { name: 'Use the algorithm from the app' }).click()
    if (isOtherTab) await expect(pictures.getByText('Step 1 of 5')).toBeVisible()
    else await setup(page, 'UR LF').click()
  }
  expect(errors).toEqual([])
})

test('the memo picture: step by step with the keyboard, offline, on a small phone', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const memo = page.getByRole('group', { name: 'The memo, step by step' })
  const next = memo.getByRole('button', { name: 'Next' })
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
  await page.goto('/learn/edge/op?chapter=tracing')
  await expect(memo).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)

  // The user has Z for X.
  await next.focus()
  for (let step = 2; step <= 12; step++) await page.keyboard.press('Enter')
  await expect(memo.getByText('Step 11 of 11')).toBeVisible()
  await expect(memo.getByText('DP SH KI LN ZQ').filter({ visible: true })).toBeVisible()
  await expect(memo.getByText(/The memo is complete/)).toBeVisible()
  await expect(next).toBeFocused()
  expect(await fits()).toBe(true)
  await isAccessible(page)

  // The next chapter starts at its first step again.
  await page.goto('/learn/tcenter/u2?chapter=tracing')
  await next.click()
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(memo.getByText('Step 1 of 9')).toBeVisible()
  for (let step = 2; step <= 7; step++) await next.click()
  await expect(memo.getByText(/Start a new cycle at the first of them: J \(Fr\)/)).toBeVisible()
  // The letters are large enough on a 5x5.
  const letter = await memo.locator('svg text').first().evaluate((text: SVGTextElement) => text.getScreenCTM()!.a * 28)
  expect(letter).toBeGreaterThan(13)
  expect(await fits()).toBe(true)
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'))
  await isAccessible(page)
  await page.goto('/learn/edge/op?chapter=parity')
  await expect(page.getByText('Then the parity algorithm')).toBeVisible()
  await expect(memo).toHaveCount(0)
})

for (const language of ['en', 'bg']) {
  test(`steps: picture, text, buttons, which stay in place and fit between header and navigation: ${language}`, async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/learn')
    await page.evaluate((language) => localStorage.setItem('blind-learner:device', `{"language":"${language}","theme":"dark","setupDone":true}`), language)
    // The adjusted letters are on, so the last step of a memo has the most lines.
    for (const address of ['corner/op?chapter=tracing', 'wing/r2?chapter=breaks', 'wing/r2?chapter=tracing', 'edge/3style/DE']) {
      await page.goto(`/learn/${address}`)
      const text = page.getByRole('group').locator('[aria-live]')
      await expect(text).toBeVisible()
      const steps = await text.evaluate(async (text) => {
        await document.fonts.ready
        const group = text.closest('[role=group]')!
        const next = [...group.querySelectorAll('button')].at(-1)!
        const found = []
        for (let left = text.parentElement!.children.length; left > 0; left--) {
          const boxes = [[...group.querySelectorAll('svg')].at(-1)!, text, next, group].map((element) => element.getBoundingClientRect())
          const [picture, words, button, whole] = boxes
          found.push({
            text: text.textContent, height: Math.round(whole.height), buttonAt: Math.round(button.top - whole.top),
            isInOrder: picture.bottom <= words.top && words.bottom <= button.top && button.bottom <= whole.bottom + 1,
          })
          next.click()
          await new Promise(requestAnimationFrame)
        }
        return found
      })
      expect(new Set(steps.map((step) => step.text)).size, address).toBe(steps.length)
      expect(steps.length, address).toBeGreaterThan(3)
      for (const step of steps) {
        expect(step, address).toMatchObject({ height: steps[0].height, buttonAt: steps[0].buttonAt, isInOrder: true })
        // The header and the navigation are 60px high each.
        if (isMobile) expect(step.height, address).toBeLessThanOrEqual(844 - 60 - 60)
      }
    }
  })
}

test('the notation page shows the moves as pictures and follows the slice notation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/learn')
  await page.getByRole('link', { name: 'Moves, rotations, commutators' }).click()
  await expect(page).toHaveURL('/learn/path/notation')
  await expect(page.getByRole('img', { name: 'The right face, clockwise' })).toBeVisible()
  await expect(page.locator('main svg[viewBox] [data-arrow]').first()).toBeVisible()
  const slice = page.getByRole('listitem').filter({ has: page.getByRole('img', { name: 'Only the slice next to R. Turns like R' }) })
  await expect(slice).toHaveText('r')
  // Four of a 5x5 next to each other, large enough to read.
  const row = page.getByRole('list').filter({ has: slice }).getByRole('img')
  const boxes = await Promise.all((await row.all()).map(async (picture) => (await picture.boundingBox())!))
  expect(boxes).toHaveLength(4)
  expect(new Set(boxes.map(({ y }) => y)).size).toBe(1)
  for (const { width } of boxes) expect(width).toBeGreaterThan(70)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await isAccessible(page)
  await page.goto('/settings')
  await page.getByRole('radiogroup', { name: 'Slice notation' }).getByText('2R', { exact: true }).click()
  await page.goto('/learn/notation')
  await expect(slice).toHaveText('2R')
})

test('works offline after the first visit', { tag: '@phone' }, async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.goto('/learn/notation')
  await expect(page.getByRole('img', { name: 'The middle slice between L and R. Turns like L' })).toBeVisible()
  await page.goto('/learn/corner/op')
  await page.getByRole('link', { name: 'Next' }).click()
  await expect(page.getByText('Chapter 2 of 6')).toBeVisible()
  await page.goto('/learn/corner/op/C')
  await expect(page.getByRole('heading', { name: 'Algorithm for C' })).toBeVisible()
})

test('M2 shows which letters change in the second place of a pair', async ({ page }) => {
  const memo = page.getByRole('group', { name: 'The memo, step by step' })
  const raw = page.getByText('BP GI FV SR EN').filter({ visible: true })
  const adjusted = page.getByText('BP GS FV SR EN').filter({ visible: true })
  const toLastStep = async () => {
    for (let step = 2; step <= 11; step++) await memo.getByRole('button', { name: 'Next' }).click()
  }
  await page.goto('/learn/edge/m2?chapter=tracing')
  await expect(memo).toBeVisible()
  await expect(raw).toHaveCount(0)
  await expect(adjusted).toHaveCount(0)
  await toLastStep()
  await expect(raw).toBeVisible()
  await expect(adjusted).toBeVisible()
  await expect(memo.locator('mark').filter({ visible: true })).toHaveText('S')
  await isAccessible(page)
  await page.goto('/learn/edge/m2?view=algs')
  await expect(setup(page, 'FL')).toHaveText("LFLU' L' U")
  await expect(setup(page, 'UF')).toContainText('Second in a pair: the algorithm for W')
  await setup(page, 'UF').click()
  await expect(page.getByText('M U2 M U2')).toBeVisible()
  await field(page).fill("U2 M' U2 M")
  await expect(page.getByText(/^This does not solve C/)).toBeVisible()
  await isAccessible(page)

  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Show adjusted letters' }).click()
  await page.goto('/learn/edge/m2?view=algs')
  await expect(setup(page, 'UF')).toContainText('A whole algorithm, without another M2')
  await expect(page.getByText(/^Second in a pair/)).toHaveCount(0)
  await page.goto('/learn/edge/m2?chapter=tracing')
  await toLastStep()
  await expect(raw).toBeVisible()
  await expect(adjusted).toHaveCount(0)
  await expect(memo.locator('mark').filter({ visible: true })).toHaveCount(0)
})

test('unknown lessons and letters are not found', { tag: '@phone' }, async ({ page }) => {
  // B is the buffer, 3-style has pairs and no x-center lesson, and the last ones are names that every object has.
  for (const address of ['/learn/edge/op/B', '/learn/edge/3style/CA', '/learn/edge/3style/A', '/learn/xcenter/3style', '/learn/face/op', '/learn/edge/op/toString', '/learn/toString/op']) {
    await page.goto(address)
    await expect(page.getByRole('heading', { name: 'Page not found' }), address).toBeVisible()
  }
  await page.goto('/learn/edge/op?chapter=nothing&view=nothing')
  await expect(page.getByText('Chapter 1 of 8')).toBeVisible()
})

test('Orozco: inserts, special targets, and the second target backwards', async ({ page }) => {
  await page.goto('/learn/corner/orozco?view=algs')
  await expect(page.getByText("Interchange U', between an insert and its undoing")).toBeVisible()
  await expect(setup(page, 'UFL')).toContainText('Special: a whole algorithm')
  await expect(setup(page, 'UBR')).toContainText('Nothing to do')
  await setup(page, 'RDB').click()
  await expect(page.getByText('Insert, U\', undo the insert, U')).toBeVisible()
  await expect(page.getByText('Second in a pair: backwards')).toBeVisible()
  await expect(page.getByText("U' R D R' U R D' R'")).toBeVisible()
  await field(page).fill("[U', R D R']")
  await expect(page.getByText(/^This does not solve O/)).toBeVisible()
  await field(page).fill("[R D R', U']")
  await expect(page.getByText('Solves O exactly.')).toBeVisible()
  await isAccessible(page)
  await page.goto('/learn/corner/orozco?chapter=parity')
  await expect(page.getByText("D' L2 D M2 D' L2 D")).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Advanced' })).toHaveCount(0)
  await isAccessible(page)
})

test('M2 and Orozco: the other ways for parity are tips, with an example', async ({ page }) => {
  await page.goto('/learn/edge/m2?view=tips')
  await expect(page.getByRole('heading', { name: 'No parity algorithm', level: 2 })).toBeVisible()
  await expect(page.locator('dl').first()).toContainText('GO EJ SL HI NB')
  await expect(page.getByText('Then the parity algorithm')).toHaveCount(0)
  await isAccessible(page)
  await page.goto('/learn/corner/orozco?view=tips')
  await expect(page.getByRole('heading', { name: 'Only one parity algorithm with M2 edges', level: 2 })).toBeVisible()
  const example = page.locator('dl').first()
  await expect(example).toContainText('GO QE JS LH MC TI')
  await expect(example).toContainText(`Then the parity algorithm${J_PERM}`)
  await expect(page.getByText('Then the parity algorithm')).toHaveCount(1)
  await isAccessible(page)
})

test('U2 x-centers: setups, B and D, and own algs that work on 4x4 and 5x5', async ({ page }) => {
  await page.goto('/learn/xcenter/u2?chapter=special')
  await expect(page.getByText('WB ZD EN HO')).toBeVisible()
  await expect(page.getByText('WD ZB EN HO')).toBeVisible()
  await expect(page.locator('dl mark')).toHaveText(['D', 'B'])
  await isAccessible(page)
  await expect(page.getByRole('radio', { name: 'Basic' })).toBeChecked()
  await page.getByRole('radio', { name: 'Advanced' }).check()
  await expect(page.getByText('WB ZD EN HO')).toHaveCount(0)
  await expect(page.getByText("U r u r' U r u' r' U2", { exact: true })).toBeVisible()
  await expect(page.getByText('Both letters are special: BD or DB.')).toBeVisible()
  await isAccessible(page)
  await page.goto('/learn/xcenter/u2?chapter=letters')
  await expect(page.getByRole('radio', { name: '4x4' })).toBeChecked()
  await page.goto('/learn/xcenter/u2?view=algs')
  await expect(page.getByText('U2, after every setup')).toBeVisible()
  await expect(setup(page, 'Lub')).toContainText("r u r'")
  await expect(setup(page, 'Dfl')).toContainText("D r2 D' r2 D r2")
  await expect(setup(page, 'Ubr')).toContainText("[Rw' F': [U r U', l']] U2")
  await expect(setup(page, 'Ubr')).toContainText('A whole algorithm, without another U2')
  await expect(setup(page, 'Ubr')).toContainText('Second in a pair: the algorithm for D')
  await expect(setup(page, 'Ufr')).toContainText('No setup')
  await isAccessible(page)
  await setup(page, 'Lub').click()
  await expect(page.getByText('At the end, the layer that U2 turns has to be half turned, as after the U2.')).toBeVisible()
  // Moves the U layer too.
  await field(page).fill("U r u r'")
  await expect(page.getByText(/^This does not solve E/)).toBeVisible()
  await field(page).fill("r u r' U2 r u' r'")
  await expect(page.getByText('Solves E exactly.')).toBeVisible()
  await field(page).fill("r' u' r")
  await expect(page.getByText(/^This does not solve E/)).toBeVisible()
  await page.goto('/learn/notation')
  await expect(page.getByRole('img', { name: 'Only the third layer from R. Turns like R: the same layer as M, the other way' })).toBeVisible()
})

test('U2 +-centers: setups, A and C, and own algs on the 5x5', async ({ page }) => {
  await page.goto('/learn/tcenter/u2?chapter=special')
  await expect(page.getByText('AM VC ZF OH')).toBeVisible()
  await expect(page.getByText('AM VA ZF OH')).toBeVisible()
  await expect(page.locator('dl mark')).toHaveText(['A'])
  await isAccessible(page)
  await page.getByRole('radio', { name: 'Advanced' }).check()
  await expect(page.getByText("U' r E r' U' r E' r' U2", { exact: true })).toBeVisible()
  await isAccessible(page)
  await page.goto('/learn/tcenter/u2?view=algs')
  await expect(page.getByText('U2, after every setup')).toBeVisible()
  await expect(page.getByText('Odd number of targets: add B')).toBeVisible()
  await expect(setup(page, 'Rf')).toContainText("r E r'")
  await expect(setup(page, 'Ub')).toContainText("[M: [S' u S, U2]] U2")
  await expect(setup(page, 'Ub')).toContainText('A whole algorithm, without another U2')
  await expect(setup(page, 'Ub')).toContainText('Second in a pair: the algorithm for C')
  await expect(setup(page, 'Ur')).toContainText('No setup')
  await isAccessible(page)
  await setup(page, 'Rf').click()
  // Moves the U layer too.
  await field(page).fill("U r E r'")
  await expect(page.getByText(/^This does not solve P/)).toBeVisible()
  await field(page).fill("r E r' U2 r E' r'")
  await expect(page.getByText('Solves P exactly.')).toBeVisible()
  await field(page).fill("2R E 2R'")
  // The same as the app's, in 2R notation.
  await expect(page.getByText('This is the algorithm from the app.')).toBeVisible()
})

test('r2 wings: setups, I and S, parity, and own algs that work on 4x4 and 5x5', async ({ page }) => {
  await page.goto('/learn/wing/r2?chapter=special')
  await expect(page.getByText('JB MI')).toBeVisible()
  await expect(page.getByText('JB MS')).toBeVisible()
  await expect(page.locator('dl mark')).toHaveText(['S'])
  await isAccessible(page)
  await page.goto('/learn/wing/r2?chapter=parity')
  await expect(page.getByText('Then the parity algorithm')).toBeVisible()
  await page.goto('/learn/wing/r2?view=algs')
  await expect(page.getByText('r2, after every setup')).toBeVisible()
  await expect(setup(page, 'FRd')).toContainText("U R U'")
  await expect(setup(page, 'UFl')).toContainText("l' U R' U' B' R2 B")
  await expect(setup(page, 'FUr')).toContainText("[F: [d, R U R']] r2")
  await expect(setup(page, 'FUr')).toContainText('A whole algorithm, without another r2')
  await expect(setup(page, 'FUr')).toContainText('Second in a pair: the algorithm for S')
  await expect(setup(page, 'UBr')).toContainText('No setup')
  await isAccessible(page)
  await setup(page, 'FRd').click()
  await expect(page.getByText('At the end, the layer that r2 turns has to be half turned, as after the r2.')).toBeVisible()
  // Turns the r slice in the setup.
  await field(page).fill("r U R U'")
  await expect(page.getByText(/^This does not solve J/)).toBeVisible()
  await field(page).fill("U R U' r2 U R' U'")
  await expect(page.getByText('Solves J exactly.')).toBeVisible()
  // On a 4x4 3L is the r slice, on a 5x5 the middle slice.
  await field(page).fill("U R U' 3L2 U R' U'")
  await expect(page.getByText(/^This does not solve J/)).toBeVisible()
  await field(page).fill("2U 2U' U R U'")
  await expect(page.getByText('Solves J exactly, as a setup for the r2.')).toBeVisible()
})

test('the letters page shows edges and corners in the letters of the user', async ({ page }) => {
  await page.goto('/learn')
  await expect(page.getByRole('main').getByRole('link').nth(1)).toContainText('Which sticker has which letter')
  await page.getByRole('main').getByRole('link', { name: 'Which sticker has which letter' }).click()
  await expect(page.getByRole('heading', { name: 'Letters', level: 1 })).toBeFocused()
  await expect(page.getByText('Edge UF: C on the white sticker, I on the green sticker.')).toBeVisible()
  // In the path Speffz is introduced before the picture. To look up a letter, the picture comes first.
  const top = async (locator: Locator) => (await locator.boundingBox())!.y
  const rule = page.getByRole('heading', { name: 'The standard letters' })
  const choice = page.getByRole('radiogroup', { name: 'Letters of', exact: true })
  expect(await top(rule)).toBeLessThan(await top(choice))
  // Changed in Settings.
  await expect(page.getByText('X → Z')).toBeVisible()
  await page.getByText('Letters of every face as text').click()
  await expect(page.getByText('U V W Z')).toBeVisible()
  await isAccessible(page)
  await page.getByRole('radio', { name: 'Corners' }).check()
  await expect(page).toHaveURL('/learn/path/letters?type=corner')
  await expect(page.getByText(/^Corner UFR: C on/)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Corners' })).toBeChecked()
  // Not as a step of the path.
  await expect(page.getByRole('link', { name: '+-centers' })).toHaveCount(0)
  await page.goto('/learn/letters')
  await expect(rule).toBeVisible()
  expect(await top(rule)).toBeGreaterThan(await top(page.getByText('Letters of every face as text')))
  expect(await top(choice)).toBeLessThan(await top(rule))
  await page.getByRole('link', { name: '+-centers' }).click()
  await expect(page).toHaveURL('/learn/tcenter/u2?chapter=letters')
  await page.goto('/learn/letters')
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page).toHaveURL('/learn')
})

test('the letters page leads back to the same place in a lesson', async ({ page }) => {
  for (const address of ['/learn/corner/op?chapter=setups', '/learn/corner/op?view=tips&chapter=setups']) {
    for (const back of ['header', 'phone']) {
      await page.goto(address)
      await page.getByRole('link', { name: 'Letters', exact: true }).click()
      await expect(page.getByText(/^Corner UFR/)).toBeVisible()
      await page.getByRole('radio', { name: 'Edges' }).check()
      await expect(page).toHaveURL('/learn/letters?type=edge')
      if (back === 'phone') await page.goBack()
      else await page.getByRole('link', { name: 'Back' }).click()
      await expect(page).toHaveURL(address)
    }
  }
  // From a chapter that was opened inside the lesson, the title gets the focus.
  await page.goto('/learn/edge/m2?chapter=idea')
  await page.getByRole('link', { name: 'Next' }).click()
  await page.getByRole('link', { name: 'All letters of edges and corners' }).click()
  await expect(page.getByText(/^Edge UF/)).toBeVisible()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(page).toHaveURL('/learn/edge/m2?chapter=letters')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})

test('the arrow keys are for the picture that was last clicked or reached with Tab', async ({ page }) => {
  await page.goto('/learn/corner/3style?chapter=example')
  const pictures = page.getByRole('group', { name: 'What the algorithm does on the cube' })
  await expect(pictures).toHaveCount(1)
  const step = (index: number, number: number) => expect(pictures.nth(index).getByText(new RegExp(`^Step ${number} of`)).first()).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await step(0, 1)
  await pictures.first().locator('svg').first().click()
  await page.keyboard.press('ArrowRight')
  await step(0, 2)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await step(0, 2)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await step(0, 1)
  await page.keyboard.down('ArrowRight')
  for (let i = 0; i < 5; i++) await page.keyboard.down('ArrowRight')
  await page.keyboard.up('ArrowRight')
  await step(0, 2)
  // Not from a list.
  await page.getByRole('combobox', { name: 'Chapters' }).focus()
  await page.keyboard.press('Control+ArrowRight')
  await step(0, 2)

  // With two on a page: the one reached with Tab, and then the one clicked.
  await page.goto('/learn/corner/orozco?view=tips')
  const forms = page.locator('section', { has: page.getByRole('heading', { name: 'The other form' }) })
  const closed = forms.getByRole('button', { name: 'Show on the cube' })
  await expect(closed.first()).toBeVisible()
  while (await closed.count()) await closed.first().click()
  const [one, two] = [0, 1].map((index) => forms.getByRole('group', { name: 'What the algorithm does on the cube' }).nth(index))
  const isAt = (picture: Locator, number: number) => expect(picture.locator('[aria-live]')).toContainText(`Step ${number} of`)
  await two.getByRole('button', { name: 'Next' }).focus()
  await page.keyboard.press('ArrowRight')
  await isAt(two, 2)
  await isAt(one, 1)
  await one.locator('svg').first().click()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await isAt(one, 3)
  await isAt(two, 2)
})

const box = (page: Page, tip: string, position: string) =>
  page.locator('section', { has: page.getByRole('heading', { name: tip }) }).locator('div.rounded-card', { hasText: position }).first()
/** What is stored as the own alg of a letter, or null. */
const storedAlg = (page: Page, id: string) =>
  page.evaluate(
    (key) =>
      new Promise<unknown>((resolve) => {
        const opening = indexedDB.open('blind-learner')
        opening.onsuccess = () => {
          const reading = opening.result.transaction('records').objectStore('records').get(['alg', key])
          reading.onsuccess = () => resolve(reading.result?.data ?? null)
        }
      }),
    id,
  )

test('"Use this one" in the tips: saves, says so, and undoes', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/learn/edge/m2/N')
  await field(page).fill("R B' R' B")
  await expect(page.getByText('This is the algorithm from the app.')).toBeVisible()
  await field(page).fill("R B' R' B2 B'")
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/view=algs/)
  await page.goto('/learn/edge/m2?view=tips')
  const [turned, still] = [box(page, 'Other algorithms', 'RB'), box(page, 'Several setups', 'RB')]
  const use = (at: Locator) => at.getByRole('button', { name: 'Use this one' })
  const undo = (at: Locator) => at.getByRole('button', { name: 'Undo' })
  await expect(page.getByRole('button', { name: 'Use this one' })).toHaveCount(10)
  await isAccessible(page)
  await use(turned).focus()
  await page.keyboard.press('Enter')
  await expect(turned).toContainText('You use this one')
  await expect(undo(turned)).toBeFocused()
  expect(await storedAlg(page, 'edge/m2/N')).toEqual({ text: "[l U' R' U: M2]" })
  await use(still).click()
  await expect(still).toContainText('You use this one')
  await expect(use(turned)).toBeVisible()
  await expect(undo(turned)).toHaveCount(0)
  await isAccessible(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

  // It is the own alg everywhere, and "Undo" is still there after a look at it.
  const views = page.getByRole('navigation', { name: 'Parts of this lesson' })
  await views.getByRole('link', { name: 'Algorithms' }).click()
  await expect(setup(page, 'RB')).toContainText("[u R u': M2]")
  await expect(setup(page, 'RB')).toContainText('yours')
  await views.getByRole('link', { name: 'Tips & tricks' }).click()
  await undo(still).click()
  await expect(turned).toContainText('You use this one')
  await undo(turned).click()
  await expect(use(turned)).toBeFocused()
  await expect(undo(turned)).toHaveCount(0)
  expect(await storedAlg(page, 'edge/m2/N')).toEqual({ text: "R B' R' B2 B'" })

  // After leaving the page the alg stays, without the way back.
  await use(still).click()
  await expect(undo(still)).toBeVisible()
  await page.goto('/learn')
  await page.goto('/learn/edge/m2?view=tips')
  await expect(still).toContainText('You use this one')
  await expect(undo(still)).toHaveCount(0)
})

test('no "Undo" once another tab has chosen the same algorithm again', { tag: '@phone' }, async ({ page, context }) => {
  await page.goto('/learn/edge/m2?view=tips')
  const other = await context.newPage()
  await other.addInitScript(() => localStorage.setItem('blind-learner:device', '{"language":"en","theme":"dark","setupDone":true}'))
  await other.goto('/learn/edge/m2?view=tips')
  const [turned, still] = [(at: Page) => box(at, 'Other algorithms', 'RB'), (at: Page) => box(at, 'Several setups', 'RB')]
  await turned(page).getByRole('button', { name: 'Use this one' }).click()
  await expect(turned(page).getByRole('button', { name: 'Undo' })).toBeFocused()
  await still(other).getByRole('button', { name: 'Use this one' }).click()
  await expect(still(page)).toContainText('You use this one')
  await turned(other).getByRole('button', { name: 'Use this one' }).click()
  await expect(turned(page)).toContainText('You use this one')
  await expect(turned(other).getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(turned(page).getByRole('button', { name: 'Undo' })).toHaveCount(0)
})

test('"Use this one" says when it cannot save, and is only where there is something to choose', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/learn/corner/orozco?view=tips')
  await expect(page.getByRole('button', { name: 'Use this one' })).toHaveCount(8)
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  const first = box(page, 'The other form', 'FDR')
  await first.getByRole('button', { name: 'Use this one' }).click()
  await expect(first.getByRole('alert')).toHaveText('This could not be saved. Try again.')
  await expect(first.getByRole('button', { name: 'Use this one' })).toBeVisible()
  expect(await storedAlg(page, 'corner/orozco/K')).toBeNull()
  for (const [address, count] of [['edge/op?view=tips', 8], ['corner/op?view=tips', 0], ['edge/3style?view=tips', 0], ['corner/3style?view=tips', 0], ['tcenter/u2?view=tips', 0], ['edge/m2?chapter=slice', 0]] as const) {
    await page.goto(`/learn/${address}`)
    await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Use this one' })).toHaveCount(count)
  }
})

test('the page of an alg has a link to the field at its end, which adds nothing to the history', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/learn/edge/op?view=algs')
  await setup(page, 'FL').click()
  await expect(field(page)).not.toBeInViewport()
  await page.getByRole('link', { name: 'Your algorithm' }).click()
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toBeInViewport()
  await expect(page).toHaveURL(/\/L\?chapter=idea$/)
  await isAccessible(page)
  await page.goBack()
  await expect(page).toHaveURL(/view=algs/)
})

for (const language of ['en', 'bg']) {
  test(`chapter names are whole at 360 px, below the number of the chapter: ${language}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('blind-learner:device', value), JSON.stringify({ language, theme: 'light', setupDone: true }))
    await page.setViewportSize({ width: 360, height: 640 })
    for (const path of [
      'edge/op', 'corner/op', 'edge/m2', 'corner/orozco', 'edge/3style', 'corner/3style', 'wing/r2', 'xcenter/u2', 'tcenter/u2',
      'multiblind', 'bigblind', 'path/corners', 'path/edges',
    ]) {
      await page.goto(`/learn/${path}`)
      const menu = page.getByRole('main').getByRole('combobox')
      await expect(menu).toBeVisible()
      const at = await menu.evaluate(async (select: HTMLSelectElement) => {
        await document.fonts.ready
        const { width, top } = select.getBoundingClientRect()
        const number = select.previousElementSibling!.getBoundingClientRect()
        const article = select.closest('article')!.getBoundingClientRect()
        // As wide as its longest name.
        select.style.width = 'max-content'
        return { width, needed: select.getBoundingClientRect().width, all: article.width, gap: top - number.bottom }
      })
      expect(at.needed, path).toBeLessThanOrEqual(at.width)
      expect(at.width, path).toBe(at.all)
      expect(at.gap, path).toBeGreaterThanOrEqual(0)
    }
  })
}
