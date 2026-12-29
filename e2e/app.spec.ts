import { expect, test } from '@playwright/test'

// The first start opens the welcome page; unknown addresses show the not-found page.
const setup = { name: 'Blind Learner', level: 1 }
const notFound = { name: 'Page not found', level: 1 }

test('opens, and deep links load the app', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', setup)).toBeVisible()
  await page.goto('/some/deep/link')
  await expect(page.getByRole('heading', notFound)).toBeVisible()
})

test('follows the system theme', { tag: '@phone' }, async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(14, 17, 22)')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(244, 246, 249)')
})

test('has an installable manifest with icons of the stated size', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifest = await (await page.request.get(href!)).json()
  expect(manifest).toMatchObject({ name: 'Blind Learner', display: 'standalone', start_url: '/' })
  const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes)
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']))
  for (const icon of manifest.icons) {
    const actual = await page.evaluate(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      return `${image.naturalWidth}x${image.naturalHeight}`
    }, icon.src)
    expect(actual).toBe(icon.sizes)
  }
})

test('works offline after the first visit, deep links and fonts included', { tag: '@phone' }, async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', setup)).toBeVisible()
  // The illustration on the welcome page comes from the service worker too.
  const illustration = page.locator('img[src="/icon-192.png"]')
  await expect.poll(() => illustration.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await page.goto('/some/deep/link')
  await expect(page.getByRole('heading', notFound)).toBeVisible()
  const loaded = await page.evaluate(async () => {
    const fonts = await Promise.all([
      document.fonts.load('16px Inter', 'Aж'),
      document.fonts.load('16px "JetBrains Mono"', 'Aж'),
    ])
    return fonts.map((faces) => faces.length)
  })
  expect(loaded).toEqual([2, 2])
})

test('has the right theme before the app script runs', { tag: '@phone' }, async ({ page }) => {
  await page.route('**/assets/*.js', (route) => route.abort())
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(14, 17, 22)')
  await expect(page.locator('#root')).toBeEmpty()
})
