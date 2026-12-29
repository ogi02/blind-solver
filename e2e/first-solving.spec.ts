import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const setUp = (page: Page, device: object = {}) =>
  page.addInitScript((settings) => {
    if (!localStorage.getItem('blind-learner:device')) localStorage.setItem('blind-learner:device', settings)
  }, JSON.stringify({ language: 'en', theme: 'dark', setupDone: true, ...device }))
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const compare = (page: Page) => page.getByRole('link', { name: 'Compare after every letter' })
const toLesson = (page: Page) => page.getByRole('link', { name: 'Back to the lesson' })
/** Without them the lesson has another height, so its end is at another place. */
const fonts = (page: Page) => page.evaluate(() => document.fonts.ready.then(() => undefined))
const scrollOf = (page: Page) => page.evaluate(() => Math.round(window.scrollY))
/** Everything that is stored about lessons. */
const lessonRecords = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const opening = indexedDB.open('blind-learner')
        opening.onerror = () => reject(opening.error)
        opening.onsuccess = () => {
          const reading = opening.result.transaction('records').objectStore('records').getAll()
          reading.onsuccess = () => {
            opening.result.close()
            resolve(reading.result.filter(({ kind }) => kind === 'lesson').map(({ id }) => id))
          }
        }
      }),
  )

for (const [address, step, count, first] of [
  ['/learn/path/corners?chapter=tracing', 'corners', 6, 'Corner 1 of 6: I (FUL)'],
  ['/learn/corner/op?chapter=tracing', 'corners', 6, 'Corner 1 of 6: I (FUL)'],
  ['/learn/path/edges?chapter=tracing', 'edges', 10, 'Edge 1 of 10: D (UL)'],
] as const) {
  test(`the first solving from ${address}: every way back leads to the same place`, async ({ page }) => {
    await setUp(page)
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto(address)
    for (const way of ['header', 'phone', 'button']) {
      await compare(page).scrollIntoViewIfNeeded()
      await fonts(page)
      const place = await scrollOf(page)
      expect(place).toBeGreaterThan(0)
      await compare(page).click()
      await expect(page).toHaveURL(`/learn/path/${step}/compare`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Compare after every letter')
      await expect(page.getByText(/^Hold the cube .* Do the scramble and compare\.$/)).toBeVisible()
      await expect(button(page, 'My cube looks different')).toHaveCount(0)
      await button(page, 'Next').click()
      await expect(page.getByText(first)).toBeVisible()
      await button(page, 'Next').click()
      await page.reload()
      await expect(page.getByText(new RegExp(` 2 of ${count}: `))).toBeVisible()
      await fonts(page)
      if (way === 'header') await page.getByRole('link', { name: 'Back', exact: true }).click()
      else if (way === 'phone') await page.goBack()
      else {
        for (let letter = 3; letter <= count; letter++) {
          await page.keyboard.press('ArrowRight')
          await expect(page.getByText(new RegExp(` ${letter} of ${count}: `))).toBeVisible()
        }
        await expect(page.getByText(/ is solved\. The cube is solved\.$/)).toBeVisible()
        await expect(button(page, 'Next')).toHaveCount(0)
        await expect(page.getByRole('link', { name: /solve \d|Next/ })).toHaveCount(0)
        await expect(toLesson(page)).toBeFocused()
        await isAccessible(page)
        await page.keyboard.press('Enter')
      }
      await expect(page).toHaveURL(address)
      await expect(compare(page)).toBeInViewport()
      await expect.poll(() => scrollOf(page)).toBe(place)
    }
    // It is neither an example solve nor progress.
    expect(await lessonRecords(page)).toEqual([])
  })
}

test('from a lesson opened without a chapter, and by its address', async ({ page }) => {
  await setUp(page)
  await page.goto('/learn/corner/op?chapter=idea')
  for (const name of ['Buffer and targets', 'Setup moves', 'Memorizing']) {
    await page.getByRole('link', { name: 'Next', exact: true }).click()
    await expect(page.getByRole('heading', { name, level: 2 })).toBeFocused()
  }
  await expect.poll(() => lessonRecords(page)).toHaveLength(3)
  await page.goto('/learn/corner/op')
  await expect(page.getByRole('heading', { name: 'Memorizing', level: 2 })).toBeVisible()
  await compare(page).click()
  await button(page, 'Next').click()
  await page.reload()
  await expect(page.getByText(/^Corner 1 of 6/)).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL('/learn/corner/op?chapter=tracing')
  await expect(compare(page)).toBeInViewport()

  await page.goto('/learn/path/edges/compare?letter=10')
  await expect(page.getByText('Q (BU) is solved. The cube is solved.')).toBeVisible()
  // A tap this soon would count as a second one on "Next".
  await toLesson(page).press('Enter')
  await expect(page).toHaveURL('/learn/path/edges?chapter=tracing')
  await page.goto('/learn/path/corners/compare?letter=99')
  await expect(page.getByText(/^Hold the cube/)).toBeVisible()
  await page.getByRole('link', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL('/learn/path/corners?chapter=tracing')
  await page.goto('/learn/path/first/compare')
  await expect(page.getByText(/^Hold the cube/)).toHaveCount(0)
})

test('"My cube looks different" in the first solving', async ({ page }) => {
  await setUp(page)
  await page.goto('/learn/path/corners/compare?letter=1')
  await button(page, 'My cube looks different').click()
  const mistakes = page.getByRole('region', { name: 'Which one looks like your cube?' }).getByRole('listitem')
  await expect(mistakes.first()).toContainText("You didn't undo the setup")
  await isAccessible(page)
  await button(page, 'My cube is right again').click()
  await expect(page.getByText(/^Corner 1 of 6/)).toBeVisible()
})

test('every step of the first solving fits a small phone, in Bulgarian and the light theme', async ({ page }) => {
  await setUp(page, { language: 'bg', theme: 'light' })
  await page.setViewportSize({ width: 360, height: 640 })
  for (const [step, count] of [['corners', 6], ['edges', 10]] as const) {
    await page.goto(`/learn/path/${step}/compare`)
    const next = button(page, 'Напред')
    await expect(next).toBeVisible()
    await expect(page.getByRole('navigation')).toHaveCount(0)
    const top = (await next.boundingBox())!.y
    const last = page.getByRole('link', { name: 'Назад към урока' })
    for (let letter = 0; letter <= count; letter++) {
      const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])
      expect(size, `${step} ${letter}`).toEqual([360, 640])
      expect((await (letter < count ? next : last).boundingBox())!.y).toBe(top)
      if (letter < count) await next.click()
    }
    await expect(page.getByText(/ е наредено\. Кубът е нареден\.$/)).toBeVisible()
    await isAccessible(page)
  }
})

for (const [language, following, done] of [['en', /^Next: /, 'Both done.'], ['bg', /^Напред: /, 'И двата етапа са готови.']] as const) {
  test(`setup pictures two by two, and "Both done" with the next step in sight: ${language}`, async ({ page }) => {
    const count = (done: number) => (language === 'en' ? `${done} of 2 done` : `Готови ${done} от 2`)
    await setUp(page, { language })
    await page.setViewportSize({ width: 360, height: 640 })
    for (const step of ['corners', 'edges']) {
      await page.goto(`/learn/path/${step}?chapter=setups`)
      const figures = page.getByRole('main').getByRole('figure')
      await expect(figures).toHaveCount(4)
      const boxes = await figures.evaluateAll((all) =>
        all.map((figure) => {
          const { left, right, top } = figure.getBoundingClientRect()
          return { left, right, top, isCut: [...figure.querySelectorAll('svg, p')].some((part) => part.getBoundingClientRect().right > innerWidth || part.scrollWidth > part.clientWidth + 1) }
        }),
      )
      expect(boxes.map(({ top }) => top)).toEqual([boxes[0].top, boxes[0].top, boxes[2].top, boxes[2].top])
      expect(boxes[2].top).toBeGreaterThan(boxes[0].top)
      for (const box of boxes) expect(box).toMatchObject({ isCut: false })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)

      for (const isRowOpen of step === 'corners' ? [false, true] : [false]) {
        await page.goto(`/learn/path/${step}?chapter=practice`)
        if (isRowOpen) await page.getByRole('button', { name: /2x2/ }).click()
        const tick = button(page, language === 'en' ? "I've done it" : 'Готово, стана')
        await tick.click()
        await expect(page.getByText(count(1))).toBeVisible()
        await tick.click()
        // Above the navigation, not only on the screen.
        const bottom = (await page.getByRole('navigation').last().boundingBox())!.y
        for (const place of [page.getByText(done), page.getByRole('link', { name: following })]) {
          await expect(place).toBeInViewport({ ratio: 1 })
          await expect.poll(async () => { const box = (await place.boundingBox())!; return box.y >= 0 && box.y + box.height <= bottom }).toBe(true)
        }
        // For the next round.
        for (const stage of [0, 1]) {
          await page.locator('main ol button[aria-expanded]').nth(stage).click()
          await button(page, language === 'en' ? 'Not done yet' : 'Още не е готово').click()
          await expect(page.getByText(count(1 - stage))).toBeVisible()
        }
      }
    }
  })
}

test('the closed row of the practice with corners', async ({ page }) => {
  await setUp(page)
  await page.goto('/learn/path/corners?chapter=practice')
  const row = page.getByRole('button', { name: 'With a 2x2 or a normal scramble' })
  await expect(row).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByText(/2x2 has only corners/)).toHaveCount(0)
  await row.click()
  await expect(page.getByText(/2x2 has only corners/)).toBeVisible()
  await expect(page.getByText(/Here the edges are mixed too/)).toBeVisible()
  await isAccessible(page)
})
