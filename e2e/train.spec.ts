import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device'))
      localStorage.setItem('blind-learner:device', '{"language":"en","theme":"dark","setupDone":true}')
  })
})

const card = (page: Page) => page.getByTestId('card')
/** Taps right after a button appears are ignored, so wait like a person would. */
const settle = (page: Page) => page.waitForTimeout(350)
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
const isAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
/** The case on the card: what the Next button is described by. */
const shown = (page: Page) =>
  button(page, 'Next').evaluate((element) => document.getElementById(element.getAttribute('aria-describedby')!)!.textContent!)
/** Goes on with the keyboard until this case comes. */
async function goTo(page: Page, name: string) {
  for (let i = 0; i < 60 && (await shown(page)) !== name; i++) await page.keyboard.press('ArrowRight')
  expect(await shown(page)).toBe(name)
}

test('one tap to the drill: tap to check, and Next, with or without looking', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/train')
  await expect(page.getByRole('heading', { name: 'Algorithm trainer', level: 1 })).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText(/Specials|to do|weak|new/i)
  // Sets for wings and centers are below the heading of the big cubes.
  await expect(page.locator('section', { has: page.getByRole('heading', { name: 'Big cubes (4x4 and 5x5)' }) }).getByRole('link')).toHaveCount(3)
  await isAccessible(page)
  await page.getByRole('link', { name: 'OP · 3x3 edges' }).click()
  await expect(page).toHaveURL('/train/edge/op')
  await expect(button(page, 'Next')).toBeFocused()
  await goTo(page, 'A')
  await expect(card(page)).toContainText('A')
  await expect(card(page)).not.toContainText('Lw2')
  await expect(page.getByRole('main')).not.toContainText(/scramble|success|seen/i)
  await isAccessible(page)
  await settle(page)
  await card(page).click()
  await expect(card(page)).toContainText("Lw2 D' L2")
  await expect(card(page)).toContainText('Setup, T-perm, undo the setup')
  await expect(button(page, 'Show algorithm')).toHaveCount(0)
  await isAccessible(page)
  expect(await fits(page)).toBe(true)

  await settle(page)
  await button(page, 'Next').click()
  await expect(button(page, 'Show algorithm')).toBeVisible()
  const second = await shown(page)
  expect(second).not.toBe('A')
  // A double tap does not skip a case.
  await button(page, 'Next').click()
  expect(await shown(page)).toBe(second)
  await settle(page)
  await button(page, 'Next').click()
  await expect.poll(() => shown(page)).not.toBe(second)

  await page.getByRole('link', { name: 'End session' }).click()
  await expect(page).toHaveURL('/train')
  // Nothing was saved.
  const count = () =>
    page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const open = indexedDB.open('blind-learner')
          open.onsuccess = () => {
            const all = open.result.transaction('records').objectStore('records').getAll()
            all.onsuccess = () => resolve(all.result.filter(({ kind }) => kind === 'reviewLog' || kind === 'algList').length)
          }
        }),
    )
  expect(await count()).toBe(0)
})

test('with the keyboard: every case once a round, never twice in a row', async ({ page }) => {
  await page.goto('/train/edge/m2')
  await expect(button(page, 'Next')).toBeFocused()
  const seen: string[] = []
  for (let i = 0; i < 54; i++) {
    seen.push(await shown(page))
    await page.keyboard.press(['Space', 'Enter', 'ArrowRight'][i % 3])
  }
  const round = seen.slice(0, 27)
  expect(new Set(round).size).toBe(27)
  expect([...seen.slice(27)].sort()).toEqual([...round].sort())
  expect(seen.some((name, i) => name === seen[i - 1])).toBe(false)
  // A does nothing in M2. The others that are not letters are in the same drill.
  expect(round).not.toContain('A')
  expect(round).toEqual(expect.arrayContaining(['C', '2nd target, C', '2nd target, W', '2nd target, I', '2nd target, S', 'Parity', 'Flip UF UB']))

  await goTo(page, 'Flip UF UB')
  await page.keyboard.press('ArrowDown')
  await expect(card(page)).toContainText("M' U M' U M' U2 M U M U M U2")
  await page.keyboard.press('Space')
  await goTo(page, '2nd target, C')
  await page.keyboard.press('ArrowDown')
  await expect(card(page)).toContainText('M U2 M U2')
  await isAccessible(page)
  // A key that is held down shows one more case, not many.
  await page.keyboard.down('Enter')
  const next = await shown(page)
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter')
  expect(await shown(page)).toBe(next)
  await page.keyboard.up('Enter')
})

test('OP corners: twists by the pieces and their direction; own algorithms and positions', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Show sticker positions' }).click()
  await page.goto('/learn/corner/op/K')
  await page.getByRole('textbox', { name: 'Your algorithm' }).fill("R' D'")
  await button(page, 'Save').click()
  await expect(page).toHaveURL(/view=algs/)
  await page.goto('/train/corner/op')
  await goTo(page, 'K, FDR')
  await page.keyboard.press('ArrowDown')
  await expect(card(page)).toContainText("R' D'")
  await expect(card(page)).toContainText('yours')
  await goTo(page, 'Twist UFR UFL, UFR clockwise, UFL counterclockwise')
  await page.keyboard.press('ArrowDown')
  await expect(card(page)).toContainText("R' D R D' R' D R U' R' D' R D R' D' R U")
  await goTo(page, 'Twist UFR UFL, UFR counterclockwise, UFL clockwise')
  await goTo(page, 'Parity')
})

test('3-style: the choice of letters, also after reloading and going back', async ({ page }) => {
  await page.goto('/train')
  await page.getByRole('radio', { name: 'All methods' }).check()
  await page.getByRole('link', { name: /^3-style · 3x3 edges/ }).click()
  await expect(page).toHaveURL('/train/edge/3style')
  await expect(page.getByRole('link', { name: 'Drill 463 cases' })).toBeVisible()
  await expect(page.getByRole('combobox')).toHaveCount(2)
  await page.getByLabel('First letter').selectOption('D')
  await page.getByLabel('Second letter').selectOption('D')
  await expect(page.getByText('No cases match.')).toBeVisible()
  await page.getByLabel('Second letter').selectOption('E')
  await isAccessible(page)
  await page.getByRole('link', { name: 'Drill 1 case' }).click()
  await expect(page).toHaveURL('/train/edge/3style/session?first=D&second=E')
  // One case: it comes again.
  for (let i = 0; i < 3; i++) {
    await expect.poll(() => shown(page)).toBe('Flip, DE')
    await page.keyboard.press('ArrowDown')
    await expect(card(page)).toContainText('[F E F2 E2 F')
    await page.keyboard.press('Space')
    await expect(button(page, 'Show algorithm')).toBeVisible()
  }
  await page.reload()
  await expect.poll(() => shown(page)).toBe('Flip, DE')
  await page.goBack()
  await expect(page.getByLabel('Second letter')).toHaveValue('E')
  await page.getByLabel('Second letter').selectOption('')
  await page.getByRole('link', { name: /^Drill \d+ cases$/ }).click()
  for (let i = 0; i < 25; i++) {
    await expect(button(page, 'Next')).toBeVisible()
    expect(await shown(page)).toMatch(/^(Flip, )?D[A-X]$/)
    await page.keyboard.press('ArrowRight')
  }
  await page.getByRole('link', { name: 'End session' }).click()
  await expect(page).toHaveURL('/train/edge/3style?first=D')

  // C is the buffer.
  await page.goto('/train/edge/3style/session?first=C')
  await expect(page.getByText('No cases match.')).toBeVisible()
  await isAccessible(page)
  await page.getByRole('link', { name: 'Choose other letters' }).click()
  await expect(page).toHaveURL('/train/edge/3style')
})

test('Orozco: 1st target, 2nd target or both, also after reloading and going back', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  /** One round, by keyboard. */
  const round = async (count: number) => {
    const seen: string[] = []
    await expect(button(page, 'Next')).toBeVisible()
    for (let i = 0; i < count; i++) {
      seen.push(await shown(page))
      await page.keyboard.press('ArrowRight')
    }
    expect(new Set(seen).size).toBe(count)
    return seen.sort()
  }
  const letters = [...'ADEFGHIKLNOPQRSTUVWX']
  const twist = 'Twist UFR UFL, UFR clockwise, UFL counterclockwise'
  const target = page.getByRole('radiogroup', { name: 'Targets' })
  const start = page.getByRole('link', { name: 'Start', exact: true })

  await page.goto('/learn/corner/orozco/H')
  await page.getByRole('textbox', { name: 'Your algorithm' }).fill("[R D' R', U']")
  await button(page, 'Save').click()
  await expect(page).toHaveURL(/view=algs/)
  await page.goto('/train')
  await page.getByRole('radio', { name: 'All methods' }).check()
  await page.getByRole('link', { name: /^Orozco/ }).click()
  await expect(page).toHaveURL('/train/corner/orozco')
  await expect(target.getByRole('radio')).toHaveCount(3)
  await expect(target.getByRole('radio', { name: 'Both' })).toBeChecked()
  await isAccessible(page)
  expect(await fits(page)).toBe(true)
  await start.click()
  await expect(page).toHaveURL('/train/corner/orozco/session')
  const both = letters.flatMap((letter) => [`1st target, ${letter}`, `2nd target, ${letter}`])
  expect(await round(41)).toEqual([...both, twist].sort())
  await goTo(page, '1st target, H')
  await page.keyboard.press('ArrowDown')
  await expect(card(page)).toContainText('1st target')
  await expect(card(page)).toContainText("[R D' R', U']")
  await expect(card(page)).toContainText('yours')
  await isAccessible(page)

  await page.getByRole('link', { name: 'End session' }).click()
  await expect(page).toHaveURL('/train/corner/orozco')
  await target.getByRole('radio', { name: '2nd target' }).check()
  await page.reload()
  await expect(target.getByRole('radio', { name: '2nd target' })).toBeChecked()
  await start.click()
  await expect(page).toHaveURL('/train/corner/orozco/session?target=second')
  await page.reload()
  expect(await round(20)).toEqual(letters)
  await goTo(page, 'H')
  await page.keyboard.press('ArrowDown')
  await expect(card(page)).toContainText("U' R D' R' U R D R'")
  await expect(card(page)).toContainText('backwards')

  await page.goBack()
  await expect(target.getByRole('radio', { name: '2nd target' })).toBeChecked()
  await target.getByRole('radio', { name: '1st target' }).check()
  await start.click()
  await expect(page).toHaveURL('/train/corner/orozco/session?target=first')
  expect(await round(21)).toEqual([...letters, twist].sort())
  await page.getByRole('link', { name: 'End session' }).click()
  await expect(page).toHaveURL('/train/corner/orozco?target=first')

  // What cannot be chosen is left out.
  await page.goto('/train/corner/orozco?target=third')
  await expect(target.getByRole('radio', { name: 'Both' })).toBeChecked()
  await page.goto('/train/corner/orozco/session?target=third&first=C')
  await expect(button(page, 'Next')).toBeVisible()
  expect(await shown(page)).toMatch(/^(1st|2nd) target, |^Twist /)
})

test('old addresses open the drill, and unknown sets are not found', async ({ page }) => {
  for (const old of ['specials', 'specials/session?mode=drill', 'session?mode=drill&weak=1', 'lists/abc', 'lists/new', 'specials/lists/abc']) {
    await page.goto(`/train/edge/op/${old}`)
    await expect(button(page, 'Next')).toBeVisible()
    await expect(page).toHaveURL('/train/edge/op')
  }
  for (const [old, now] of [
    ['specials?mode=drill', 'session'],
    ['specials/session', 'session'],
    ['lists/abc', 'session'],
    ['session?mode=drill&first=D&list=abc', 'session?mode=drill&first=D&list=abc'],
  ]) {
    await page.goto(`/train/corner/3style/${old}`)
    await expect(button(page, 'Next')).toBeVisible()
    await expect(page).toHaveURL(`/train/corner/3style/${now}`)
  }
  for (const [old, now] of [
    ['specials', 'session'],
    ['lists/abc', 'session'],
    ['session?mode=drill&weak=1', 'session?mode=drill&weak=1'],
  ]) {
    await page.goto(`/train/corner/orozco/${old}`)
    await expect(button(page, 'Next')).toBeVisible()
    await expect(page).toHaveURL(`/train/corner/orozco/${now}`)
  }
  for (const unknown of ['edge/orozco', 'edge/orozco/session', 'edge/nothing', 'wing/3style', 'wing/3style/session', 'edge/nothing/specials', 'nothing/op']) {
    await page.goto(`/train/${unknown}`)
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  }
})

test('offline, also a 3-style set that was never opened', { tag: '@phone' }, async ({ page, context }) => {
  await page.goto('/train')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.goto('/train/corner/3style/session')
  await expect(button(page, 'Next')).toBeVisible()
  await page.goto('/train/corner/orozco')
  await page.getByRole('radio', { name: '2nd target' }).check()
  await page.getByRole('link', { name: 'Start', exact: true }).click()
  await expect(button(page, 'Next')).toBeVisible()
  await page.goto('/train/wing/r2')
  await expect(page.getByText('Big cubes (4x4 and 5x5)')).toBeVisible()
  await expect(button(page, 'Next')).toBeVisible()
})

test('2R slice style: the algs of the lessons, the Algs tab and the trainer', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('radio', { name: '2R' }).check()
  await page.goto('/learn/tcenter/u2?chapter=setups')
  await expect(page.getByRole('main')).toContainText("[2R E 2R': U2]")
  await expect(page.getByRole('main')).not.toContainText("r E r'")
  await page.goto('/learn/tcenter/u2?view=algs')
  const rf = page.getByRole('main').getByRole('link', { name: 'Rf' })
  await expect(rf).toContainText("2R E 2R'")
  await rf.click()
  await expect(page.getByRole('main')).toContainText("2R E 2R' U2 2R E' 2R'")
  await expect(page.getByRole('main')).not.toContainText("r E r'")

  await page.goto('/train/tcenter/u2')
  await goTo(page, 'P')
  await page.keyboard.press('ArrowDown')
  await expect(card(page)).toContainText("2R E 2R'")
  await expect(card(page)).not.toContainText("r E r'")
})

const main = (page: Page) => page.getByRole('main')
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true })

test('back to the letters before, as they were left, also into the round before', async ({ page }) => {
  await page.goto('/train/edge/m2')
  await expect(back(page)).toHaveAttribute('aria-disabled', 'true')
  await settle(page)
  const first = await shown(page)
  // Grey, but still a button that can be clicked.
  await back(page).click({ force: true })
  await page.keyboard.press('ArrowLeft')
  expect(await shown(page)).toBe(first)

  // One round and two more, with the alg of every third one open.
  const seen = [first]
  const isOpen = (index: number) => index % 3 === 0
  for (let i = 0; i < 28; i++) {
    if (isOpen(i)) await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Space')
    seen.push(await shown(page))
  }
  for (let i = 27; i >= 0; i--) {
    await page.keyboard.press('ArrowLeft')
    expect(await shown(page)).toBe(seen[i])
    await expect(button(page, 'Show algorithm')).toHaveCount(isOpen(i) ? 0 : 1)
  }
  await expect(back(page)).toHaveAttribute('aria-disabled', 'true')
  for (let i = 1; i <= 28; i++) {
    await page.keyboard.press('ArrowRight')
    expect(await shown(page)).toBe(seen[i])
  }
  // The second round goes on after the last one seen.
  for (let i = 29; i < 54; i++) {
    await page.keyboard.press('Space')
    seen.push(await shown(page))
  }
  expect([...seen.slice(27)].sort()).toEqual([...seen.slice(0, 27)].sort())
  expect(new Set(seen).size).toBe(27)

  // Reloading starts anew.
  await page.reload()
  await expect(back(page)).toHaveAttribute('aria-disabled', 'true')
})

test('"Back" by click and by keyboard, and a held key goes back once', async ({ page }) => {
  await page.goto('/train/edge/op')
  const seen = [await shown(page)]
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Space')
    seen.push(await shown(page))
  }
  await page.keyboard.down('ArrowLeft')
  for (let i = 0; i < 5; i++) await page.keyboard.down('ArrowLeft')
  await page.keyboard.up('ArrowLeft')
  expect(await shown(page)).toBe(seen[3])
  // After a click, Space is still "Next".
  await settle(page)
  await back(page).click()
  expect(await shown(page)).toBe(seen[2])
  await expect(button(page, 'Next')).toBeFocused()
  await page.keyboard.press('Space')
  expect(await shown(page)).toBe(seen[3])
  // Reached with Tab, it keeps the focus, up to the first letter and there too.
  await back(page).focus()
  for (const index of [2, 1, 0, 0]) {
    await page.keyboard.press('Enter')
    expect(await shown(page)).toBe(seen[index])
    await expect(back(page)).toBeFocused()
  }
  await page.keyboard.press('Alt+ArrowDown')
  await expect(button(page, 'Show algorithm')).toBeVisible()
  await isAccessible(page)
})

for (const language of ['en', 'bg']) {
  test(`every card of the drills fits a small phone, with "Back" just above the big buttons (${language})`, async ({ page, isMobile }) => {
    test.setTimeout(120_000)
    await page.addInitScript(
      (chosen) => {
        localStorage.setItem('blind-learner:device', JSON.stringify({ language: chosen, theme: 'light', setupDone: true }))
        localStorage.setItem('blind-learner:settings', '{"showPositions":true}')
      },
      language,
    )
    // With a mouse there is one more line, for the keys.
    const height = isMobile ? 640 : 680
    await page.setViewportSize({ width: 360, height })
    const [backName, nextName] = language === 'en' ? ['Back', 'Next'] : ['Назад', 'Напред']
    const next = page.getByRole('button', { name: nextName, exact: true })
    for (const [set, count] of [['edge/op', 24], ['corner/op', 24], ['edge/m2', 27], ['corner/orozco/session', 41], ['wing/r2', 25], ['xcenter/u2', 26], ['tcenter/u2', 26], ['corner/3style/session', 40]] as const) {
      await page.goto(`/train/${set}`)
      await expect(next).toBeVisible()
      const top = (await next.boundingBox())!.y
      for (let i = 0; i < count; i++) {
        for (const isOpen of [false, true]) {
          if (isOpen) await page.keyboard.press('ArrowDown')
          const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])
          expect(size, `${set} ${await next.evaluate((element) => document.getElementById(element.getAttribute('aria-describedby')!)!.textContent)}`).toEqual([360, height])
          expect((await next.boundingBox())!.y).toBe(top)
        }
        await page.keyboard.press('ArrowRight')
      }
      const box = (await page.getByRole('button', { name: backName, exact: true }).boundingBox())!
      expect(box.x).toBe(20)
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(top - box.y - box.height).toBeLessThan(10)
    }
  })
}

test('the screen stays on in a drill, not at the choice before it, and again after another app', { tag: '@phone' }, async ({ page }) => {
  await page.addInitScript(() => {
    let locks: EventTarget[] = []
    const show = () => (document.documentElement.dataset.locks = `${locks.length}`)
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          const lock = Object.assign(new EventTarget(), {
            released: false,
            release: async () => {
              lock.released = true
              locks = locks.filter((other) => other !== lock)
              show()
              lock.dispatchEvent(new Event('release'))
            },
          })
          locks.push(lock)
          show()
          return lock
        },
      },
    })
    let visibility = 'visible'
    Object.defineProperty(document, 'visibilityState', { get: () => visibility })
    Object.assign(window, {
      setVisibility: (state: string) => {
        visibility = state
        if (state === 'hidden') for (const lock of locks) void (lock as unknown as { release: () => void }).release()
        document.dispatchEvent(new Event('visibilitychange'))
      },
    })
  })
  const setVisibility = (state: string) => page.evaluate((to) => (window as unknown as { setVisibility: (state: string) => void }).setVisibility(to), state)
  const locks = page.locator('html')
  await page.goto('/train/corner/orozco')
  await expect(page.getByRole('link', { name: 'Start', exact: true })).toBeVisible()
  await expect(page.locator('html[data-locks]')).toHaveCount(0)
  await page.getByRole('link', { name: 'Start', exact: true }).click()
  await expect(locks).toHaveAttribute('data-locks', '1')
  await page.keyboard.press('Space')
  await setVisibility('hidden')
  await expect(locks).toHaveAttribute('data-locks', '0')
  await setVisibility('visible')
  await expect(locks).toHaveAttribute('data-locks', '1')
  await page.getByRole('link', { name: 'End session' }).click()
  await expect(locks).toHaveAttribute('data-locks', '0')

  await page.goto('/settings')
  const section = page.getByRole('region', { name: 'Screen' }).or(page.locator('section', { has: page.getByRole('heading', { name: 'Screen', exact: true }) }))
  await expect(section.first()).toContainText('While a scramble, a solve or a drill is shown, on this device')
  await page.getByRole('switch', { name: 'Keep the screen on' }).click()
  await page.goto('/train/edge/op')
  await expect(button(page, 'Next')).toBeVisible()
  await expect(page.locator('html[data-locks]')).toHaveCount(0)
})

test('a phone that refuses to keep the screen on: the drill works', { tag: '@phone' }, async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'wakeLock', { value: { request: () => Promise.reject(new DOMException('low battery', 'NotAllowedError')) } })
  })
  await page.goto('/train/edge/op')
  const first = await shown(page)
  await page.keyboard.press('Space')
  expect(await shown(page)).not.toBe(first)
  await expect(main(page)).not.toContainText(/screen/i)
  expect(errors).toEqual([])
})
