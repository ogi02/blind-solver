import { readFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { expect, test as base, type Page } from '@playwright/test'

const DIST = path.resolve('dist')
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}

/** Serves the build as version 1; each `release()` publishes a new version of it. */
class Site {
  private version = 1
  private server: Server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost')
    const name = pathname === '/' ? 'index.html' : pathname.slice(1)
    try {
      let body = await readFile(path.join(DIST, name))
      if (this.version > 1 && name === 'index.html') {
        body = Buffer.from(body.toString().replace('<html', `<html data-release="${this.version}"`))
      }
      if (this.version > 1 && name === 'sw.js') {
        const next = body.toString().replace(/(url:"index\.html",revision:")\w+/, `$1release${this.version}`)
        if (next === body.toString()) throw new Error('index.html is not in the precache list')
        body = Buffer.from(next)
      }
      response.writeHead(200, {
        'content-type': TYPES[path.extname(name)] ?? 'application/octet-stream',
        'cache-control': 'no-store',
      })
      response.end(body)
    } catch {
      response.writeHead(404).end()
    }
  })

  release() {
    this.version++
  }
  async start() {
    await new Promise<void>((resolve) => this.server.listen(0, 'localhost', resolve))
    return `http://localhost:${(this.server.address() as AddressInfo).port}`
  }
  stop() {
    this.server.closeAllConnections()
    this.server.close()
  }
}

const test = base.extend<{ site: Site; url: string }>({
  site: async ({}, provide) => {
    const site = new Site()
    await provide(site)
    site.stop()
  },
  url: async ({ site }, provide) => provide(await site.start()),
})

const toast = (page: Page) => page.getByText('New version available')
const reload = (page: Page) => page.getByRole('button', { name: 'Reload' })
const release = (page: Page, version = 2) => page.locator(`html[data-release="${version}"]`)
const ready = (page: Page) =>
  page.evaluate(() => navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller))
const checkForUpdate = (page: Page) =>
  page.evaluate(async () => void (await (await navigator.serviceWorker.ready).update()))
/** A marker that disappears if the page reloads. */
const mark = (page: Page) => page.evaluate(() => void document.body.setAttribute('data-kept', ''))
const kept = (page: Page) => page.locator('body[data-kept]')

test('updates only the tab where the user clicks Reload', { tag: '@phone' }, async ({ page, context, site, url }) => {
  await page.goto(url)
  await ready(page)
  await page.reload()
  expect(await ready(page)).toBe(true)
  const other = await context.newPage()
  await other.goto(url)
  expect(await ready(other)).toBe(true)
  await Promise.all([mark(page), mark(other)])

  site.release()
  await checkForUpdate(page)
  await expect(toast(page)).toBeVisible()
  await expect(toast(other)).toBeVisible()
  await other.getByRole('button', { name: 'Dismiss' }).click()
  await expect(toast(other)).toBeHidden()
  await expect(kept(page)).toBeAttached()

  await reload(page).click()
  await expect(release(page)).toBeAttached()
  await expect(toast(page)).toBeHidden()

  // The other tab keeps its state, and offers the reload again.
  await expect(toast(other)).toBeVisible()
  await expect(kept(other)).toBeAttached()
  await reload(other).click()
  await expect(release(other)).toBeAttached()
})

test('Reload works in a first-visit tab that no service worker controls', { tag: '@phone' }, async ({ page, site, url }) => {
  await page.goto(url)
  expect(await ready(page)).toBe(false)
  await expect(toast(page)).toBeHidden()
  site.release()
  await checkForUpdate(page)
  await reload(page).click()
  await expect(release(page)).toBeAttached()
})

test('announces every update, also after earlier ones were dismissed', { tag: '@phone' }, async ({ page, site, url }) => {
  await page.goto(url)
  await ready(page)
  await page.reload()
  for (let update = 1; update <= 3; update++) {
    site.release()
    await checkForUpdate(page)
    await expect(toast(page)).toBeVisible()
    await page.getByRole('button', { name: 'Dismiss' }).click()
    await expect(toast(page)).toBeHidden()
  }
  site.release()
  await checkForUpdate(page)
  await reload(page).click()
  await expect(release(page, 5)).toBeAttached()
})

test('waits on the scramble pages, and comes on the next page', async ({ page, site, url }) => {
  await page.addInitScript(() => localStorage.setItem('blind-learner:device', '{"language":"en","theme":"dark","setupDone":true}'))
  await page.goto(url)
  await ready(page)
  await page.goto(`${url}/scramble`)
  site.release()
  await checkForUpdate(page)
  // The update is there, and still nothing appears.
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting)).toBe(true)
  await page.waitForTimeout(300)
  await expect(toast(page)).toHaveCount(0)
  await page.getByRole('link', { name: 'MBLD' }).click()
  await expect(page).toHaveURL(/\/scramble\/mbld$/)
  await expect(toast(page)).toHaveCount(0)
  await page.getByRole('link', { name: 'Learn', exact: true }).filter({ visible: true }).click()
  await expect(toast(page)).toBeVisible()
  await reload(page).click()
  await expect(release(page)).toBeAttached()
})
