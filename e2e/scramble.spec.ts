import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device')) {
      localStorage.setItem('blind-learner:device', JSON.stringify({ language: 'en', theme: 'dark', setupDone: true }))
    }
  }),
)

const MOVES = /^([UDLRFB]w?[2']? ?)+$/
/** The scramble of the single events. */
const scramble = (page: Page) => page.getByRole('main').locator('p.font-mono')
const rows = (page: Page) => page.getByRole('main').getByRole('listitem')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const event = (page: Page, name: string) => page.getByRole('radio', { name })
const problems = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((node) => node.target).join(' | ')}`)

test('makes scrambles for every event, and remembers the event and its scramble', { tag: '@phone' }, async ({ page }) => {
  const workers: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/scramble.worker-')) workers.push(request.url())
  })
  await page.goto('/scramble')
  await expect(event(page, '3BLD')).toBeChecked()
  for (const [name, fewest, most] of [
    ['3BLD', 15, 25],
    ['4BLD', 30, 60],
    ['5BLD', 60, 60],
    ['3x3 corners', 5, 25],
    ['3x3 edges', 5, 25],
  ] as const) {
    await event(page, name).check()
    await expect(page.getByRole('heading', { name: `${name} · #1` })).toBeVisible({ timeout: 25_000 })
    await expect(scramble(page)).toHaveText(MOVES)
    const moves = (await scramble(page).innerText()).split(' ').length
    expect(moves, name).toBeGreaterThanOrEqual(fewest)
    expect(moves, name).toBeLessThanOrEqual(most)
  }
  // One for 4x4 and one for the rest. More would mean that cubing.js's own worker starts ours again.
  expect(workers).toHaveLength(2)

  const first = await scramble(page).innerText()
  await button(page, 'New scramble').click()
  await expect(page.getByRole('heading', { name: '3x3 edges · #2' })).toBeVisible()
  const second = await scramble(page).innerText()
  expect(second).not.toBe(first)
  await page.reload()
  await expect(event(page, '3x3 edges')).toBeChecked()
  await expect(scramble(page)).toHaveText(second)
})

test('shows a scramble only once it is saved', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/scramble')
  await expect(page.getByRole('heading', { name: '3BLD · #1' })).toBeVisible({ timeout: 25_000 })
  // Keeps the database busy, so that saving has to wait.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('blind-learner-scrambles')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const store = open.result.transaction('sets', 'readwrite').objectStore('sets')
          let isHeld = true
          addEventListener('release', () => (isHeld = false))
          const hold = () => {
            store.count().onsuccess = () => {
              resolve()
              if (isHeld) hold()
            }
          }
          hold()
        }
      }),
  )
  await button(page, 'New scramble').click()
  await expect(page.getByText('Making a scramble…')).toBeVisible()
  await page.evaluate(() => dispatchEvent(new Event('release')))
  await expect(page.getByRole('heading', { name: '3BLD · #2' })).toBeVisible()
  const second = await scramble(page).innerText()
  await page.reload()
  await expect(scramble(page)).toHaveText(second)
})

test.describe('with the clipboard', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

  test('MBLD: any number of cubes, copied as a numbered list', async ({ page }) => {
    await page.goto('/scramble')
    await page.getByRole('link', { name: 'MBLD' }).click()
    await expect(page.getByRole('heading', { name: 'MBLD', level: 1 })).toBeFocused()
    await expect(button(page, 'Copy all')).toBeEnabled({ timeout: 25_000 })
    await expect(rows(page)).toHaveCount(8)
    const cubes = page.getByRole('textbox', { name: 'Number of cubes' })
    const before = await rows(page).allInnerTexts()
    await button(page, 'Fewer cubes').click()
    await expect(rows(page)).toHaveCount(7)
    await cubes.fill('12')
    await cubes.press('Enter')
    await expect(rows(page)).toHaveCount(12)
    // The cubes that were there stay.
    expect((await rows(page).allInnerTexts()).slice(0, 7)).toEqual(before.slice(0, 7))
    // Not a number of cubes.
    await cubes.fill('101')
    await cubes.blur()
    await expect(cubes).toHaveValue('12')

    await button(page, 'Copy all').click()
    await expect(page.getByText('Copied.')).toBeVisible()
    const lines = (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/)
    expect(lines).toHaveLength(12)
    for (const [i, line] of lines.entries()) {
      expect(line.startsWith(`${i + 1}. `)).toBe(true)
      expect(line.replace(/^\d+\. /, '')).toMatch(MOVES)
    }

    // Opens here again, and going back leads to the other events.
    await page.goto('/scramble')
    await expect(page).toHaveURL('/scramble/mbld')
    await expect(rows(page)).toHaveCount(12)
    await page.getByRole('link', { name: 'Back' }).click()
    await expect(event(page, '3BLD')).toBeChecked()
    await page.reload()
    await expect(page).toHaveURL('/scramble')
  })
})

test('a large MBLD set shows its progress and can be cancelled', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/scramble/mbld')
  await expect(button(page, 'Copy all')).toBeEnabled({ timeout: 25_000 })
  const before = await rows(page).allInnerTexts()
  const cubes = page.getByRole('textbox', { name: 'Number of cubes' })
  await cubes.fill('100')
  await cubes.press('Enter')
  await expect(page.getByRole('progressbar')).toBeVisible()
  await expect(page.getByText(/^\d+\/100$/)).toBeVisible()
  await button(page, 'Cancel').click()
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  await expect(cubes).toHaveValue('8')
  expect(await rows(page).allInnerTexts()).toEqual(before)
})

test('where copying is blocked, the scramble is selected', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.goto('/scramble')
  await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
  await button(page, 'Copy').click()
  await expect(page.getByText(/Copying is blocked/)).toBeVisible()
  expect(await page.evaluate(() => getSelection()?.toString())).toBe(await scramble(page).innerText())
})

test('keeps the last 20 sets before the current one, and clears them', async ({ page }) => {
  await page.goto('/scramble')
  await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
  const first = await scramble(page).innerText()
  for (let number = 2; number <= 22; number++) {
    await button(page, 'New scramble').click()
    await expect(page.getByRole('heading', { name: `3BLD · #${number}`, exact: true })).toBeVisible()
  }
  const current = await scramble(page).innerText()
  await page.getByRole('link', { name: 'Previous scrambles' }).click()
  await expect(rows(page)).toHaveCount(20)
  await expect(page.getByText(first)).toHaveCount(0)
  await expect(page.getByText(current)).toHaveCount(0)
  expect(await problems(page)).toEqual([])

  await button(page, 'Clear history').click()
  expect(await problems(page)).toEqual([])
  await page.getByRole('dialog').getByRole('button', { name: 'Clear history' }).click()
  await expect(page.getByText('The scrambles before the current ones appear here.')).toBeVisible()
  await page.getByRole('link', { name: 'Back' }).click()
  await expect(scramble(page)).toHaveText(current)

  // On this device only: not among the records that are synced and backed up.
  const kinds = await page.evaluate(
    () =>
      new Promise<unknown[]>((resolve, reject) => {
        const open = indexedDB.open('blind-learner')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const all = open.result.transaction('records').objectStore('records').getAll()
          all.onsuccess = () => resolve(all.result.map(({ kind }) => kind))
        }
      }),
  )
  expect(kinds.filter((kind) => kind !== 'setting')).toEqual([])
})

test('says when a scramble cannot be made, and tries again', async ({ page }) => {
  await page.route('**/scramble.worker-*.js', (route) => route.abort())
  await page.goto('/scramble')
  await expect(page.getByRole('alert')).toContainText('could not be made')
  await expect(button(page, 'Copy')).toBeDisabled()
  expect(await problems(page)).toEqual([])
  await page.unroute('**/scramble.worker-*.js')
  await button(page, 'Try again').click()
  await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('keeps the screen on, unless that is switched off', async ({ page }) => {
  await page.addInitScript(() => {
    const request = () => Promise.resolve(Object.assign(new EventTarget(), { release: () => Promise.resolve() }))
    Object.defineProperty(navigator, 'wakeLock', { value: { request } })
  })
  await page.goto('/scramble')
  await expect(page.getByText('Screen stays on')).toBeVisible()
  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Keep the screen on' }).click()
  await page.goto('/scramble')
  await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
  await expect(page.getByText('Screen stays on')).toHaveCount(0)
})

test('works offline for every event, without having been opened before', { tag: '@phone' }, async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.goto('/scramble')
  for (const name of ['3BLD', '4BLD', '5BLD', '3x3 corners', '3x3 edges']) {
    await event(page, name).check()
    await expect(page.getByRole('heading', { name: `${name} · #1` })).toBeVisible({ timeout: 25_000 })
    await expect(scramble(page)).toHaveText(MOVES)
  }
})

test.describe('in two tabs', () => {
  // A service worker would answer instead of the route below.
  test.use({ serviceWorkers: 'block' })

  test('a scramble from the other tab does not stop this one', { tag: '@phone' }, async ({ page, context }) => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route('**/scramble.worker-*.js', async (route) => {
      await held
      await route.continue()
    })
    await page.goto('/scramble')
    await expect(page.getByText('Making a scramble…')).toBeVisible()
    const other = await context.newPage()
    await other.goto('/scramble')
    await expect(scramble(other)).toHaveText(MOVES, { timeout: 25_000 })
    // Long enough for the other tab's scramble to arrive here.
    await page.waitForTimeout(500)
    release()
    await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
    await expect(page.getByText('Making a scramble…')).toHaveCount(0)
  })
})

for (const language of ['en', 'bg']) {
  for (const theme of ['dark', 'light']) {
    test(`is accessible with scrambles shown: ${language}, ${theme}`, async ({ page }) => {
      await page.addInitScript(
        (value) => localStorage.setItem('blind-learner:device', value),
        JSON.stringify({ language, theme, setupDone: true }),
      )
      await page.goto('/scramble')
      await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
      expect(await problems(page)).toEqual([])
      await page.getByRole('main').getByRole('button').last().click()
      await expect(page.getByRole('heading', { name: '3BLD · #2' })).toBeVisible()
      await page.goto('/scramble/mbld')
      await expect(rows(page)).toHaveCount(8, { timeout: 25_000 })
      expect(await problems(page)).toEqual([])
      await page.goto('/scramble/history')
      await expect(rows(page)).toHaveCount(1)
      expect(await problems(page)).toEqual([])
    })
  }
}

/** Shows this scramble as the current one of the event. */
async function put(page: Page, event: string, moves: string) {
  await page.evaluate(
    ({ event, moves }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('blind-learner-scrambles')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const transaction = open.result.transaction('sets', 'readwrite')
          transaction.objectStore('sets').clear()
          transaction.objectStore('sets').put({ id: 1, event, number: 7, scrambles: [moves] })
          transaction.oncomplete = () => {
            open.result.close()
            const device = JSON.parse(localStorage.getItem('blind-learner:device')!)
            localStorage.setItem('blind-learner:device', JSON.stringify({ ...device, scramble: { ...device.scramble, event, mbld: false } }))
            resolve()
          }
        }
      }),
    { event, moves },
  )
  await page.reload()
  await expect(scramble(page)).toHaveText(moves)
}
const turns = (count: number, faces: string[], ends: string[]) =>
  Array.from({ length: count }, (_, i) => faces[i % faces.length] + ends[i % ends.length]).join(' ')
/** The longest of each event: more moves than it ever has, and none of them short. */
const LONGEST = {
  '3bld': turns(23, ['R', 'U', 'F', 'L', 'D', 'B'], ["'", '2']),
  corners: turns(20, ['R', 'U', 'F', 'L', 'D', 'B'], ["'", '2']),
  edges: turns(20, ['R', 'U', 'F', 'L', 'D', 'B'], ["'", '2']),
  '4bld': turns(55, ['Rw', 'U', 'Fw', 'L', 'Uw', 'B'], ["'", '2']),
  '5bld': turns(60, ['Rw', 'Uw', 'Fw', 'Lw', 'Dw', 'Bw'], ["'", '2']),
}
const SMALLEST = { '3bld': 22, corners: 22, edges: 22, '4bld': 17, '5bld': 15 }
type EventId = keyof typeof LONGEST
const EVENT_IDS = Object.keys(LONGEST) as EventId[]
const is3x3 = (id: EventId) => SMALLEST[id] === 22

/** The size of the letters, and where the scramble is. */
const measure = (page: Page) =>
  scramble(page).evaluate((text) => {
    const { top, bottom, height } = text.getBoundingClientRect()
    const card = text.parentElement!.parentElement!.getBoundingClientRect()
    const words = [...text.textContent!.matchAll(/\S+/g)].map(({ index, 0: { length } }) => {
      const range = document.createRange()
      range.setStart(text.firstChild!, index)
      range.setEnd(text.firstChild!, index + length)
      return range.getClientRects().length
    })
    const navigation = [...document.querySelectorAll('nav')].map((nav) => nav.getBoundingClientRect()).find((nav) => nav.height > 0 && nav.top > 0)
    const line = parseFloat(getComputedStyle(text).lineHeight)
    return {
      size: parseFloat(getComputedStyle(text).fontSize),
      line,
      height,
      end: navigation?.top ?? innerHeight,
      top,
      bottom,
      cardBottom: card.bottom,
      cardHeight: card.height,
      isSplit: words.some((parts) => parts > 1),
      isTooWide: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }
  })

for (const [width, height] of [[360, 640], [412, 915], [1366, 768]]) {
  test(`the letters fill the card: ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/scramble')
    await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
    // The other notations have moves with a number in front.
    for (const id of EVENT_IDS) for (const moves of [LONGEST[id], `r U2 2R' 3Rw2 l' ${LONGEST[id].slice(0, 30)}`]) {
      await put(page, id, moves)
      const { size, ...at } = await measure(page)
      expect(size).toBeGreaterThanOrEqual(SMALLEST[id])
      expect(size).toBeLessThanOrEqual(40)
      expect(Number.isInteger(size)).toBe(true)
      expect(at.isSplit).toBe(false)
      expect(at.isTooWide).toBe(false)
      expect(at.bottom).toBeLessThan(at.cardBottom - 20)
      if (is3x3(id) || height > 640) {
        // One px more would not fit, unless it is the largest size.
        const isLargest = await scramble(page).evaluate((text, next) => {
          const box = text.parentElement!
          const before = box.getBoundingClientRect().height
          text.style.fontSize = `${next}px`
          return box.getBoundingClientRect().height > before
        }, size + 1)
        expect(isLargest || size === 40, `${id}: ${size}`).toBe(true)
      }
    }
  })
}

for (const [width, height] of [[360, 512], [360, 560], [375, 553], [1024, 500]]) {
  test(`the letters stay above the buttons in a low window: ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const isPractice of [false, true]) {
      if (isPractice) {
        await page.goto('/learn/path/corners?chapter=practice&stage=cornersBlind')
        await page.getByRole('link', { name: 'Open the scrambler' }).click()
      } else await page.goto('/scramble')
      await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
      await expect(page.getByRole('link', { name: 'Back to practice' })).toHaveCount(isPractice ? 1 : 0)
      let checked = 0
      for (const id of EVENT_IDS) for (const moves of [LONGEST[id], LONGEST[id].split(' ').slice(0, 16).join(' ')]) {
        await put(page, id, moves)
        const at = await scramble(page).evaluate((text, smallest) => {
          const bar = [...document.querySelectorAll('main button')].at(-1)!.parentElement!.getBoundingClientRect()
          const { bottom } = text.getBoundingClientRect()
          const size = parseFloat(text.style.fontSize)
          text.style.fontSize = `${smallest}px`
          const before = text.getBoundingClientRect().bottom
          return { size, bottom, before, barTop: bar.top, scrollY }
        }, SMALLEST[id])
        expect(at.scrollY).toBe(0)
        expect(at.size).toBeGreaterThanOrEqual(SMALLEST[id])
        if (at.before <= at.barTop) {
          checked++
          expect(at.bottom, `${id}, practice: ${isPractice}`).toBeLessThanOrEqual(at.barTop + 0.1)
        } else expect(at.size).toBe(SMALLEST[id])
      }
      expect(checked, `practice: ${isPractice}`).toBeGreaterThan(0)
    }
  })
}

test('the letters change with the window, and the card keeps its height while the next scramble is made', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/scramble')
  await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
  await put(page, '5bld', LONGEST['5bld'])
  const small = await measure(page)
  expect(small.size).toBe(15)
  await page.setViewportSize({ width: 1000, height: 1200 })
  await expect.poll(async () => (await measure(page)).size).toBe(40)
  await button(page, 'Copy').click()
  await expect(page.getByText(/Copying is blocked/)).toBeVisible()
  expect(await page.evaluate(() => getSelection()?.toString())).toBe(LONGEST['5bld'])
  await page.setViewportSize({ width: 360, height: 640 })
  await expect.poll(async () => (await measure(page)).size).toBe(15)

  const [status, card] = await page.evaluate(() => {
    const element = document.querySelector('main p.font-mono')!.parentElement!.parentElement!
    // It is there only for a moment, because the next scramble is ready.
    return new Promise<[string, number]>((resolve) => {
      const observer = new MutationObserver(() => {
        const text = element.querySelector('[role=status]')?.textContent
        if (!text) return
        observer.disconnect()
        resolve([text, element.getBoundingClientRect().height])
      })
      observer.observe(element, { childList: true, subtree: true })
      ;[...document.querySelectorAll<HTMLElement>('main button')].at(-1)!.click()
    })
  })
  expect(status).toBe('Making a scramble…')
  expect(card).toBe(small.cardHeight)
})

for (const language of ['en', 'bg']) {
  test(`sideways, the scramble is next to its buttons: ${language}`, async ({ page }) => {
    await page.addInitScript((value) => {
      if (localStorage.getItem('blind-learner:device')?.includes('scramble')) return
      localStorage.setItem('blind-learner:device', value)
    }, JSON.stringify({ language, theme: 'light', setupDone: true }))
    const texts = language === 'en' ? { copy: 'Copy', next: 'New scramble', practice: 'Back to practice', open: 'Open the scrambler' } : { copy: 'Копирай', next: 'Нов scramble', practice: 'Назад към упражнението', open: 'Отвори Scramble' }
    await page.setViewportSize({ width: 640, height: 360 })
    for (const isPractice of [false, true]) {
      if (isPractice) {
        await page.goto('/learn/path/corners?chapter=practice&stage=cornersBlind')
        await page.getByRole('link', { name: texts.open }).click()
      } else await page.goto('/scramble')
      await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
      await expect(page.getByRole('link', { name: texts.practice })).toHaveCount(isPractice ? 1 : 0)
      for (const id of EVENT_IDS) {
        await page.setViewportSize({ width: 640, height: 360 })
        await put(page, id, LONGEST[id])
        const at = await measure(page)
        expect(at.isTooWide).toBe(false)
        expect(at.isSplit).toBe(false)
        expect(at.size).toBeGreaterThanOrEqual(SMALLEST[id])
        if (is3x3(id)) expect(at.bottom).toBeLessThan(at.end)
        else expect(at.top + 2 * at.line).toBeLessThan(at.end)

        const boxes = await page.getByRole('radio').or(page.getByRole('link', { name: 'MBLD' })).evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top))
        expect(boxes).toHaveLength(6)
        expect(Math.max(...boxes) - Math.min(...boxes)).toBeLessThan(3)
        const card = (await scramble(page).locator('../..').boundingBox())!
        for (const name of [texts.copy, texts.next]) {
          const box = (await button(page, name).boundingBox())!
          expect(box.x).toBeGreaterThan(card.x + card.width)
          expect(box.y).toBeGreaterThanOrEqual(card.y)
          expect(box.y + box.height).toBeLessThanOrEqual(at.end)
        }

        await page.setViewportSize({ width: 658, height: 320 })
        const low = await measure(page)
        expect(low.top + low.line).toBeLessThan(low.end)
      }
      await page.setViewportSize({ width: 640, height: 360 })
      expect(await problems(page)).toEqual([])
    }
  })
}

test('MBLD: removed cubes come back, also after a reload, until a new set is made', async ({ page }) => {
  await page.goto('/scramble/mbld')
  await expect(button(page, 'Copy all')).toBeEnabled({ timeout: 25_000 })
  const eight = await rows(page).allInnerTexts()
  const cubes = page.getByRole('textbox', { name: 'Number of cubes' })
  const type = async (text: string) => {
    await cubes.fill(text)
    await cubes.press('Enter')
  }
  expect(await rows(page).first().evaluate((row) => getComputedStyle(row).fontSize)).toBe('18px')
  await type('3')
  await expect(rows(page)).toHaveCount(3)
  await page.reload()
  await expect(rows(page)).toHaveCount(3)
  await button(page, 'More cubes').click()
  await expect(rows(page)).toHaveText(eight.slice(0, 4).map((row) => row.replace(/\s+/, '')))
  await type('100')
  await button(page, 'Cancel').click()
  await expect(rows(page)).toHaveCount(4)
  await type('12')
  await expect(rows(page)).toHaveCount(12)
  await expect(button(page, 'Copy all')).toBeEnabled({ timeout: 25_000 })
  expect((await rows(page).allInnerTexts()).slice(0, 8)).toEqual(eight)

  await type('2')
  await expect(rows(page)).toHaveCount(2)
  await button(page, 'New set').click()
  await expect(rows(page).first()).not.toHaveText(eight[0].replace(/\s+/, ''))
  await expect(button(page, 'Copy all')).toBeEnabled({ timeout: 25_000 })
  await page.getByRole('link', { name: 'Previous scrambles' }).click()
  await page.getByText('2 cubes').click()
  await expect(rows(page).getByRole('listitem')).toHaveCount(2)
})

for (const [language, message, label] of [
  ['en', '1 to 100 cubes', 'Number of cubes'],
  ['bg', 'От 1 до 100 куба', 'Брой кубове'],
]) {
  test(`MBLD says which numbers of cubes are possible: ${language}`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('blind-learner:device', value), JSON.stringify({ language, theme: 'light', setupDone: true }))
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/scramble/mbld')
    await expect(rows(page)).toHaveCount(8, { timeout: 25_000 })
    const cubes = page.getByRole('textbox', { name: label })
    const note = page.getByRole('status').filter({ hasText: message })
    const topOfList = async () => (await rows(page).first().boundingBox())!.y
    const top = await topOfList()
    for (const [i, wrong] of ['0', '101', '1000', '2.5', '-3', 'eight'].entries()) {
      const before = i % 2 ? '7' : '8'
      await cubes.fill(wrong)
      await cubes.press('Enter')
      await expect(note).toBeVisible()
      await expect(cubes).toHaveValue(before)
      expect(await topOfList()).toBe(top)
      if (wrong === '0') expect(await problems(page)).toEqual([])
      // The next number that is allowed.
      await cubes.fill(i % 2 ? '8' : '7')
      await cubes.press('Enter')
      await expect(note).toHaveCount(0)
    }
    await cubes.fill('')
    await cubes.blur()
    await expect(cubes).toHaveValue('8')
    await expect(note).toHaveCount(0)

    await cubes.fill('0')
    await cubes.blur()
    await expect(note).toBeVisible()
    await expect(cubes).toHaveAccessibleDescription(message)
    await page.getByRole('main').getByRole('button').first().click()
    await expect(rows(page)).toHaveCount(7)
    await expect(note).toHaveCount(0)
  })
}

test('the card ends above the navigation when the space for a notch arrives after the turn', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/scramble')
  await expect(scramble(page)).toHaveText(MOVES, { timeout: 25_000 })
  const client = await page.context().newCDPSession(page)
  const endsAbove = () => measure(page).then(({ cardBottom, end }) => end - cardBottom)
  for (const [size, insets] of [
    [{ width: 640, height: 360 }, { left: 47, right: 47, bottom: 21 }],
    [{ width: 360, height: 640 }, { top: 47, bottom: 34 }],
  ] as const) {
    await page.setViewportSize(size)
    await page.waitForTimeout(300)
    const before = (await measure(page)).end
    await client.send('Emulation.setSafeAreaInsetsOverride', { insets })
    await expect.poll(async () => before - (await measure(page)).end).toBeGreaterThan(0)
    await expect.poll(endsAbove).toBeGreaterThanOrEqual(0)
    expect((await measure(page)).isTooWide).toBe(false)
  }
})
