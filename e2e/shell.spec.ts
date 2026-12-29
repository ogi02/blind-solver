import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** Starts with these device settings, unless the page already saved others. */
const startWith = (page: Page, settings: { language?: string; theme?: string; setupDone?: boolean }) =>
  page.addInitScript((value) => {
    if (!localStorage.getItem('blind-learner:device')) localStorage.setItem('blind-learner:device', value)
  }, JSON.stringify({ language: 'en', theme: 'dark', setupDone: true, ...settings }))

const ROUTES = [
  '/',
  '/learn',
  '/learn/path/start',
  '/learn/path/letters',
  '/learn/path/notation',
  '/learn/path/corners',
  '/learn/path/corners?chapter=memo',
  '/learn/path/corners?chapter=practice',
  '/learn/path/edges?chapter=memo',
  '/learn/path/edges?view=algs',
  '/learn/path/edges/C',
  '/learn/path/solves',
  '/learn/path/first',
  '/learn/fails',
  '/learn/fails?picture=edgeCycle',
  '/learn/path/next',
  '/learn/bigblind',
  '/learn/bigblind?chapter=four',
  '/learn/bigblind?chapter=five',
  '/learn/bigblind?chapter=start',
  '/learn/multiblind',
  '/learn/multiblind?chapter=palace',
  '/learn/multiblind?chapter=cubes',
  '/learn/multiblind?chapter=solving',
  '/learn/letters',
  '/learn/letters?type=corner',
  '/learn/notation',
  '/learn/edge/op',
  '/learn/edge/op?chapter=tracing',
  '/learn/edge/op?chapter=parity',
  '/learn/edge/op?view=algs',
  '/learn/edge/op?view=tips',
  '/learn/corner/op/C',
  '/pairs',
  '/pairs/BK',
  '/pairs/import',
  '/train',
  '/train/edge/m2',
  '/train/corner/op',
  '/train/wing/r2',
  '/train/corner/orozco',
  '/train/corner/orozco/session',
  '/train/edge/3style',
  '/train/edge/3style/session',
  '/scramble',
  '/scramble/mbld',
  '/scramble/history',
  '/settings',
  '/settings/letters',
  '/settings/methods',
  '/settings/learning',
  '/settings/cards',
  '/drill',
  '/about',
  '/settings/orientation',
  '/login',
  '/setup',
  '/setup/methods',
  '/setup/done',
  '/nothing/here',
]

test('first start: setup saves the choices and opens Home', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL('/welcome')
  await page.getByRole('link', { name: 'Get started' }).click()
  await expect(page).toHaveURL('/setup')
  await expect(page.getByText("If you don't know Speffz, leave the letters as they are.")).toBeVisible()
  await page.getByRole('button', { name: 'Change letters' }).click()
  await page.getByRole('textbox', { name: 'Letter for Speffz X' }).fill('Z')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'What do you solve with?' })).toBeFocused()
  // The browser's back button goes one step back, and the choice is kept.
  await page.goBack()
  await expect(page.getByRole('textbox', { name: 'Letter for Speffz X, changed' })).toHaveValue('Z')
  await page.goForward()
  await expect(page.getByText('leave 3x3 on OP: it is the method to start with')).toBeVisible()
  // Arrow keys pass over M2; only the method chosen in the end counts as being learned.
  await page.getByRole('radiogroup', { name: '3x3 edges' }).getByRole('radio', { name: 'OP' }).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.getByRole('radiogroup', { name: '3x3 edges' }).getByRole('radio', { name: 'M2' }).check()
  for (const type of ['3x3 edges', '3x3 corners']) {
    await expect(page.getByRole('radiogroup', { name: type }).getByRole('radio', { name: 'None' })).toHaveCount(0)
  }
  await expect(page.getByRole('heading', { name: 'Big cubes (4x4 and 5x5)' })).toBeVisible()
  for (const type of ['Wings', 'x-centers', '+-centers (5x5 only)']) {
    await expect(page.getByRole('radiogroup', { name: type }).getByRole('radio', { name: 'None' })).toBeChecked()
  }
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('main')).toContainText('Speffz, 1 letter changed')
  await expect(page.getByRole('definition').filter({ hasText: 'None' })).toHaveCount(3)
  await page.getByRole('button', { name: 'Start learning' }).click()
  await expect(page.getByRole('heading', { name: /^Good (morning|afternoon|evening)$/, level: 1 })).toBeVisible()

  await page.goto('/settings')
  await expect(page.getByRole('link', { name: 'Letter scheme' })).toContainText('Speffz, 1 letter changed')
  await expect(page.getByRole('link', { name: 'Active methods' })).toContainText('3x3 edges: M2')
  await expect(page.getByRole('link', { name: 'Active methods' })).toContainText('Wings: None')
  await expect(page.getByRole('link', { name: 'Learning' })).toContainText('2 methods')
})

test('without methods for big cubes, their lessons and trainers are only under "All methods"', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/setup')
  // Nothing is tapped except "Continue": "None" is stored all the same.
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Start learning' }).click()
  await expect(page.getByRole('heading', { name: /^Good /, level: 1 })).toBeVisible()
  const bigCubes = page.getByRole('heading', { name: 'Big cubes (4x4 and 5x5)' })
  const wings = page.getByRole('heading', { name: 'Wings' })
  for (const path of ['/learn', '/train']) {
    await page.goto(path)
    // The OP lessons are steps of the path in Learn, so there is nothing else to show there.
    if (path === '/learn') await expect(page.getByText(/^You are learning only OP/)).toBeVisible()
    await expect(page.getByRole('heading', { name: '3x3 edges' })).toHaveCount(path === '/learn' ? 0 : 1)
    // In Learn the group has the guide on big cubes, which is always there.
    await expect(bigCubes).toHaveCount(path === '/learn' ? 1 : 0)
    await expect(page.getByRole('link', { name: 'Big blind' })).toHaveCount(path === '/learn' ? 1 : 0)
    await expect(wings).toHaveCount(0)
    await page.getByRole('radio', { name: 'All methods' }).check()
    await expect(bigCubes).toBeVisible()
    await expect(wings).toBeVisible()
  }

  // A method chosen under "Learning" becomes the active one, and "None" takes it away again.
  await page.goto('/settings/learning')
  await page.getByRole('group', { name: 'Wings' }).getByRole('checkbox', { name: 'r2' }).check()
  await expect(page.getByRole('group', { name: 'Wings' }).getByRole('checkbox', { name: 'r2' })).toBeDisabled()
  await page.goto('/settings/methods')
  await expect(page.getByRole('radiogroup', { name: 'Wings' }).getByRole('radio', { name: 'r2' })).toBeChecked()
  await page.goto('/learn')
  await expect(bigCubes).toBeVisible()
  await expect(wings).toBeVisible()
  await expect(page.getByRole('heading', { name: 'x-centers' })).toHaveCount(0)
  await page.goto('/settings/methods')
  await page.getByRole('radiogroup', { name: 'Wings' }).getByRole('radio', { name: 'None' }).check()
  await page.goto('/settings/learning')
  await expect(page.getByRole('group', { name: 'Wings' }).getByRole('checkbox', { name: 'r2' })).not.toBeChecked()
})

test('people who finished the setup before keep r2 and U2 without stored settings', { tag: '@phone' }, async ({ page }) => {
  await startWith(page, {})
  await page.goto('/learn')
  for (const name of ['Big cubes (4x4 and 5x5)', 'Wings', 'x-centers', '+-centers (5x5 only)']) {
    await expect(page.getByRole('heading', { name })).toBeVisible()
  }
  // Also when they open the setup again.
  await page.goto('/setup/methods')
  await expect(page.getByRole('radiogroup', { name: 'Wings' }).getByRole('radio', { name: 'r2' })).toBeChecked()
  await page.goto('/setup/done')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.goto('/settings')
  await expect(page.getByRole('link', { name: 'Learning' })).toContainText('5 methods')
})

test('navigation reaches every section, and marks where you are', async ({ page }) => {
  await startWith(page, {})
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav).toHaveCount(1)
  for (const [link, title, url] of [
    ['Learn', 'Learn', '/learn'],
    ['Pairs', 'Letter pairs', '/pairs'],
    ['Train', 'Algorithm trainer', '/train'],
    ['Scramble', 'Scramble', '/scramble'],
    ['Home', /^Good /, '/'],
  ]) {
    await nav.getByRole('link', { name: link }).click()
    await expect(page).toHaveURL(url)
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeFocused()
    await expect(page).toHaveTitle(typeof title === 'string' ? `${title} · Blind Learner` : title)
    await expect(nav.getByRole('link', { name: link })).toHaveAttribute('aria-current', 'page')
    await expect(nav.locator('[aria-current=page]')).toHaveCount(1)
  }
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page).toHaveURL('/settings')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
})

test('language and theme change at once and are remembered', { tag: '@phone' }, async ({ page }) => {
  await startWith(page, {})
  await page.goto('/settings')
  await page.getByRole('radio', { name: 'Български' }).check()
  await page.getByRole('radio', { name: 'Светла' }).check()
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Настройки', level: 1 })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test.describe('with a Bulgarian browser', () => {
  test.use({ locale: 'bg-BG' })
  test('starts in Bulgarian', { tag: '@phone' }, async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Да започваме' })).toBeVisible()
  })
})

test('settings details are saved', async ({ page }) => {
  await startWith(page, {})
  await page.goto('/settings/letters')
  const letter = (speffz: string) => page.getByRole('textbox', { name: new RegExp(`^Letter for Speffz ${speffz}(, changed)?$`) })
  await letter('A').click()
  await page.keyboard.type('c')
  await expect(letter('A')).toHaveValue('C')
  await expect(letter('C')).toHaveValue('A')
  await letter('B').fill('5')
  await expect(letter('B')).toHaveValue('B')

  await page.goto('/settings/learning')
  await expect(page.getByRole('group', { name: '3x3 edges' }).getByRole('checkbox', { name: 'OP' })).toBeDisabled()
  await page.getByRole('group', { name: '3x3 edges' }).getByRole('checkbox', { name: 'M2' }).check()

  await page.goto('/settings/orientation')
  await page.getByRole('radiogroup', { name: 'Top' }).getByRole('radio', { name: 'Green' }).check()

  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Show sticker positions' }).click()
  await page.reload()
  await expect(page.getByRole('switch', { name: 'Show sticker positions' })).toBeChecked()
  await expect(page.getByRole('link', { name: 'Letter scheme' })).toContainText('Speffz, 2 letters changed')
  await expect(page.getByRole('link', { name: 'Learning' })).toContainText('6 methods')
  await expect(page.getByRole('link', { name: 'Reference orientation' })).toContainText('Top: Green · Front: White')
  await expect(page.getByRole('heading', { name: 'Big cubes' })).toHaveCount(0)
  // Buffers are fixed: there is no row or page to choose one.
  await page.goto('/settings')
  await expect(page.getByRole('link', { name: 'Buffers' })).toHaveCount(0)
  await page.goto('/settings/buffers')
  await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible()
})

test('the About page has the credits, and links all licenses', { tag: '@phone' }, async ({ page }) => {
  await startWith(page, {})
  await page.goto('/settings')
  await page.getByRole('link', { name: 'Version, credits and licenses' }).click()
  await expect(page.getByRole('link', { name: /ts-fsrs.*MIT/ })).toBeVisible()
  // Where the methods come from. Only one has no source that can be linked.
  const methods = page.locator('section', { has: page.getByRole('heading', { name: 'Methods', level: 2 }) })
  await expect(methods.getByRole('heading', { level: 3 })).toHaveText(['OP and M2', 'Orozco', '3-style', 'r2 for wings', 'U2 for centers', 'Speffz letters'])
  await expect(methods.getByRole('link')).toHaveCount(6)
  await expect(methods.getByRole('link', { name: 'Orozco tutorial (opens another website)' })).toHaveAttribute('href', /^https:\/\/docs\.google\.com\//)
  await expect(page.getByText('Blind Learner is licensed under the MIT license. The illustration belongs to the author and is not under the MIT license.')).toBeVisible()
  await page.getByRole('link', { name: 'All license texts' }).click()
  await expect(page.locator('body')).toContainText('react-router')
  await expect(page.locator('body')).toContainText('https://github.com/cs0x7f/min2phase/issues/17')
  await expect(page.locator('body')).not.toContainText('@img/sharp-wasm32')
})

/** With a finished setup, the welcome page is not shown and the others have no way back to it. */
const FIRST_ROUTES = ['/welcome', '/login', '/setup']

for (const language of ['en', 'bg']) {
  for (const theme of ['dark', 'light']) {
    for (const setupDone of [true, false]) {
      test(`every page fits and is accessible: ${language}, ${theme}${setupDone ? '' : ', first start'}`, async ({ page, isMobile }) => {
        // Many pages, each with a full check.
        test.setTimeout(120_000)
        await startWith(page, { language, theme, setupDone })
        if (isMobile) await page.setViewportSize({ width: 360, height: 640 })
        for (const route of setupDone ? ROUTES : FIRST_ROUTES) {
          await page.goto(route)
          await expect(page).toHaveURL(route)
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
          const problems = await page.evaluate(async () => {
            // The fallback font is wider.
            await document.fonts.ready
            const found: string[] = []
            const { scrollWidth, clientWidth } = document.documentElement
            if (scrollWidth > clientWidth) found.push(`scrolls sideways: ${scrollWidth} > ${clientWidth}`)
            for (const element of document.querySelectorAll('a, button, select, input')) {
              // The switch is 32px tall and extends its touch area with a pseudo-element.
              if (element.getAttribute('role') === 'switch') continue
              // Tapping anywhere on a label works.
              const { width, height } = (element.closest('label') ?? element).getBoundingClientRect()
              if (width && (height < 43.5 || width < 43.5)) {
                found.push(`small target ${Math.round(width)}x${Math.round(height)}: ${element.outerHTML.slice(0, 120)}`)
              }
            }
            for (const element of document.querySelectorAll('nav a, label, h1, button')) {
              if (element.scrollWidth > element.clientWidth + 1 && element.clientWidth) {
                found.push(`text cut off: ${element.textContent}`)
              }
            }
            return found
          })
          expect.soft(problems, route).toEqual([])
          const { violations } = await new AxeBuilder({ page }).analyze()
          expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((node) => node.target).join(' | ')}`), route).toEqual([])
        }
      })
    }
  }
}

/** The labels in `<main>` that are not whole, next to a choice of any kind. `count`: how many choices there are at least. */
async function coveredLabels(page: Page, count: number, message: string) {
  const choices = page.getByRole('main').locator('[role=radiogroup], select, [role=switch]')
  await expect.poll(() => choices.count(), message).toBeGreaterThanOrEqual(count)
  return choices.evaluateAll(async (all) => {
    await document.fonts.ready
    return all.flatMap((choice) => {
      const label = choice.previousElementSibling
      // Chips stand below a heading of their own.
      if (!label) return []
      const range = document.createRange()
      range.selectNodeContents(label)
      const box = choice.getBoundingClientRect()
      const isWhole = [...range.getClientRects()].every(
        ({ left, right, top, bottom }) => left >= 0 && right <= innerWidth && (right <= box.left || bottom <= box.top || top >= box.bottom),
      )
      return isWhole && box.right <= innerWidth ? [] : [label.textContent]
    })
  })
}

for (const language of ['en', 'bg']) {
  test(`in rows with a choice the label is whole at 360 px: ${language}`, async ({ page }) => {
    await startWith(page, { language })
    // With own letters the imports ask which ones a file uses.
    await page.addInitScript(() => localStorage.setItem('blind-learner:settings', '{"letters":"ABCDEFGHIJKLMNOPQRSTUVWZ"}'))
    await page.setViewportSize({ width: 360, height: 640 })
    for (const [route, count] of [
      ['/drill', 5], ['/settings', 6], ['/settings/cards', 2], ['/train/edge/3style', 2], ['/pairs/import', 1], ['/learn/edge/3style/import', 1],
    ] as const) {
      await page.goto(route)
      expect(await coveredLabels(page, count, route), route).toEqual([])
    }
    // Rows that come with a list over something of the user's own: "Overwrite changed pairs", and "Import: Replace all / Keep mine".
    for (const [route, mine, other, row] of [
      ['/pairs/import', 'AB abbey', 'AB acorn', '[role=switch]'],
      ['/learn/edge/3style/import', "AB, M2 D S D2 S' D2 D' M2", 'AB, [M2 D: [S, D2]]', '[value=kept]'],
    ] as const) {
      await page.goto(route)
      await page.locator('textarea').fill(mine)
      await page.getByRole('button', { name: /^(Import|Импортирай) 1 / }).click()
      await expect(page).not.toHaveURL(route)
      await page.goto(route)
      await page.locator('textarea').fill(other)
      await expect(page.getByRole('main').locator(row)).toHaveCount(1)
      expect(await coveredLabels(page, 2, route), route).toEqual([])
    }
  })
}
