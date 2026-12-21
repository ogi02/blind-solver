import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

// Requests from a service worker page would bypass the fake account service below.
test.use({ serviceWorkers: 'block' })

type Change = { kind: string; id: string; data: unknown; deleted: boolean; updatedAt: number }

/** Stands in for Supabase. The real database rules are tested in src/sync/engine.test.ts and in CI. */
function fakeService() {
  const service = {
    isDown: false,
    emails: [] as string[],
    records: new Map<string, Change & { rev: number }>(),
    rev: 0,
    async connect(context: BrowserContext) {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
      await context.route(/\/(auth|rest)\/v1\//, async (route) => {
        const request = route.request()
        const url = new URL(request.url())
        const json = (body: unknown, status = 200) => route.fulfill({ status, json: body, headers })
        if (request.method() === 'OPTIONS') return json({})
        if (service.isDown) return json({ message: 'down' }, 503)
        if (url.pathname.endsWith('/otp')) {
          service.emails.push(request.postDataJSON().email)
          return json({})
        }
        if (url.pathname.endsWith('/verify')) {
          const { email, token } = request.postDataJSON()
          if (token !== '123456') return json({ error_code: 'otp_expired', msg: 'Token has expired or is invalid' }, 403)
          const user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', email }
          return json({ access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user })
        }
        if (url.pathname.endsWith('/push_records')) {
          for (const change of request.postDataJSON().changes as Change[]) {
            const key = `${change.kind}/${change.id}`
            const saved = service.records.get(key)
            if (!saved || change.updatedAt > saved.updatedAt) service.records.set(key, { ...change, rev: ++service.rev })
          }
          return json(null)
        }
        if (url.pathname.endsWith('/records')) {
          const after = Number(url.searchParams.get('rev')!.replace('gt.', ''))
          return json([...service.records.values()].filter(({ rev }) => rev > after).sort((a, b) => a.rev - b.rev))
        }
        return json({})
      })
    },
  }
  return service
}

async function logIn(page: Page, email = 'cuber@example.com') {
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await page.getByRole('button', { name: 'I have a code' }).click()
  await page.getByLabel(/6-digit code/).fill('123 456')
  await page.getByRole('button', { name: 'Log in' }).click()
}
const status = (page: Page) => page.getByRole('main').getByRole('status').first()

test('two devices share settings through an account', async ({ browser, contextOptions }) => {
  const service = fakeService()
  const open = async () => {
    const context = await browser.newContext(contextOptions)
    await service.connect(context)
    const page = await context.newPage()
    await page.goto('/')
    return page
  }

  const phone = await open()
  // A mistyped code can be corrected; the address survives a reload.
  await phone.getByLabel('Email').fill('cuber@example.com')
  await phone.getByRole('button', { name: 'Send me an email' }).click()
  await expect(phone.getByRole('heading', { name: 'We sent an email to cuber@example.com' })).toBeFocused()
  await phone.reload()
  await expect(phone.getByRole('heading', { name: 'We sent an email to cuber@example.com' })).toBeVisible()
  await phone.getByRole('button', { name: 'I have a code' }).click()
  await expect(phone.getByLabel(/email to cuber@example.com/)).toBeFocused()
  await phone.getByLabel(/6-digit code/).fill('999999')
  await phone.getByRole('button', { name: 'Log in' }).click()
  await expect(phone.getByRole('alert')).toHaveText('This code is wrong or no longer valid.')
  await expect(phone.getByRole('button', { name: /New email in \d+ s/ })).toBeDisabled()
  await phone.getByLabel(/6-digit code/).fill('123456')
  await phone.getByRole('button', { name: 'Log in' }).click()
  await expect(phone).toHaveURL('/setup')
  await phone.getByRole('button', { name: 'Change letters' }).click()
  await phone.getByRole('textbox', { name: 'Letter for Speffz X' }).fill('Z')
  await phone.getByRole('button', { name: 'Continue' }).click()
  await phone.getByRole('button', { name: 'Continue' }).click()
  await phone.getByRole('button', { name: 'Start learning' }).click()
  await expect.poll(() => service.records.get('setting/letters')?.data).toBe('ABCDEFGHIJKLMNOPQRSTUVWZ')

  // The second device gets the settings, so it skips the setup.
  const laptop = await open()
  await logIn(laptop)
  await expect(laptop.getByRole('heading', { name: /^Good (morning|afternoon|evening)$/, level: 1 })).toBeVisible()
  await laptop.goto('/settings')
  await expect(laptop.getByRole('link', { name: 'Letter scheme' })).toContainText('Speffz, 1 letter changed')

  // A change made without a connection arrives later.
  await phone.goto('/settings')
  await phone.context().setOffline(true)
  await phone.getByRole('switch', { name: 'Show sticker positions' }).click()
  await expect(status(phone)).toContainText('Offline')
  await phone.context().setOffline(false)
  await expect(status(phone)).toContainText('Synced')
  await laptop.getByRole('button', { name: 'Sync now' }).last().click()
  await expect(laptop.getByRole('switch', { name: 'Show sticker positions' })).toBeChecked()

  // Logging out removes the data from this device only.
  await laptop.getByRole('button', { name: 'Log out' }).click()
  const dialog = laptop.getByRole('dialog', { name: 'Log out?' })
  await expect(dialog.getByRole('checkbox', { name: 'Keep data on this device' })).not.toBeChecked()
  expect((await new AxeBuilder({ page: laptop }).analyze()).violations).toEqual([])
  await dialog.getByRole('button', { name: 'Log out' }).click()
  await expect(laptop).toHaveURL('/login')
  await laptop.goto('/settings')
  await expect(laptop.getByRole('link', { name: 'Letter scheme' })).toContainText('Speffz')
  await expect(laptop.getByRole('link', { name: 'Letter scheme' })).not.toContainText('changed')
  expect(service.records.get('setting/letters')).toMatchObject({ deleted: false })
  await phone.context().close()
  await laptop.context().close()
})

test('says what is wrong when the service is down, and recovers', async ({ page, context }) => {
  const service = fakeService()
  await service.connect(context)
  service.isDown = true
  await page.goto('/login')
  await page.getByLabel('Email').fill('cuber@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(page.getByRole('alert')).toContainText('does not answer')
  service.isDown = false
  await logIn(page)
  await expect(page).toHaveURL('/setup')
  await page.goto('/settings')
  await expect(status(page)).toContainText('Synced')
  service.isDown = true
  await page.getByRole('button', { name: 'Sync now' }).last().click()
  await expect(status(page)).toContainText('Your data is safe on this device')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('a new device waits for the settings in the account before the setup', async ({ page, context }) => {
  const service = fakeService()
  service.records.set('setting/letters', { kind: 'setting', id: 'letters', data: 'ABCDEFGHIJKLMNOPQRSTUVWZ', deleted: false, updatedAt: 1, rev: 1 })
  await service.connect(context)
  await page.goto('/login')
  await page.getByLabel('Email').fill('cuber@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  // Only the data is unavailable; the login itself works.
  let isDataDown = true
  await context.route(/\/rest\/v1\//, (route) => (isDataDown ? route.fulfill({ status: 503, json: {}, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }) : route.fallback()))
  await page.getByRole('button', { name: 'I have a code' }).click()
  await page.getByLabel(/6-digit code/).fill('123456')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('alert')).toContainText('your data could not be loaded yet')
  await page.goto('/setup')
  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('alert')).toContainText('your data could not be loaded yet')
  isDataDown = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: /^Good (morning|afternoon|evening)$/, level: 1 })).toBeVisible()
  expect(service.records.get('setting/letters')?.data).toBe('ABCDEFGHIJKLMNOPQRSTUVWZ')
})

test('cancelling a restore while it waits for the account changes nothing', async ({ page, context }) => {
  const service = fakeService()
  await service.connect(context)
  await page.goto('/login')
  await logIn(page)
  await expect(page).toHaveURL('/setup')
  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Show sticker positions' }).click()
  await expect.poll(() => service.records.has('setting/showPositions')).toBe(true)
  await expect(status(page)).toContainText('Synced ·')

  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  await context.route(/\/rest\/v1\/records/, async (route) => {
    await gate
    await route.fallback()
  })
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Restore from backup' }).click(),
  ])
  const empty = { app: 'blind-learner', schemaVersion: 1, exportedAt: '2026-01-01T00:00:00Z', records: [] }
  await chooser.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(empty)) })
  await page.getByRole('radio', { name: /Replace everything/ }).check()
  await page.getByRole('button', { name: 'Replace', exact: true }).click()
  await expect(page.getByRole('button', { name: 'One moment…' })).toBeDisabled()
  await page.getByRole('button', { name: 'Cancel' }).click()
  release()
  await expect(status(page)).toContainText('Synced ·')
  // Long enough for a replace to have run and reached the account.
  await page.waitForTimeout(3000)
  await expect(page.getByRole('switch', { name: 'Show sticker positions' })).toBeChecked()
  expect(service.records.get('setting/showPositions')).toMatchObject({ deleted: false })
})

test('after sending, the page explains the link and asks for a code only on request', async ({ page, context }) => {
  const service = fakeService()
  await service.connect(context)
  await page.clock.install()
  await page.goto('/login')
  await page.getByLabel('Email').fill('cuber@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  const sent = page.getByRole('heading', { name: 'We sent an email to cuber@example.com' })
  await expect(sent).toBeFocused()
  await expect(page.getByText('in this same browser')).toBeVisible()
  await expect(page.getByText('Copy the link and paste it')).toBeVisible()
  await expect(page.getByLabel(/6-digit code/)).toBeHidden()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  await page.clock.fastForward(61_000)
  await page.getByRole('button', { name: 'Send a new email' }).click()
  await expect(page.getByRole('button', { name: /New email in \d+ s/ })).toBeDisabled()
  await expect(sent).toBeFocused()
  expect(service.emails).toEqual(['cuber@example.com', 'cuber@example.com'])

  await page.getByRole('button', { name: 'Change email' }).click()
  await expect(page.getByLabel('Email')).toBeFocused()
  await expect(page.getByLabel('Email')).toHaveValue('cuber@example.com')

  // A link that failed keeps the address, so a new email is one tap away.
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(sent).toBeVisible()
  await page.goto('/login?error=access_denied&error_code=otp_expired')
  await expect(page.getByRole('alert')).toContainText('already used, or too old')
  await expect(sent).toBeVisible()

  // The message is about the old link, so it does not come back after a new email.
  await page.clock.fastForward(61_000)
  await page.getByRole('button', { name: 'Send a new email' }).click()
  await expect(page).toHaveURL('/login')
  await expect(sent).toBeFocused()
  await page.reload()
  await expect(sent).toBeVisible()
  await expect(page.getByRole('alert')).toBeHidden()

  // Asking for the code field does not submit it.
  await page.evaluate(() => {
    document.addEventListener('invalid', () => (document.body.dataset.invalid = 'yes'), true)
  })
  await page.getByRole('button', { name: 'I have a code' }).click()
  await expect(page.getByLabel(/6-digit code/)).toBeFocused()
  await expect(page.locator('body')).not.toHaveAttribute('data-invalid')
})

test('a link that did not work says why and offers a new email', async ({ page, context }) => {
  await fakeService().connect(context)
  await page.goto('/login?code=from-another-browser')
  await expect(page.getByRole('alert')).toContainText('opened in a different browser')
  await page.goto('/login#error=access_denied&error_code=otp_expired')
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('opened in a different browser')
  await expect(page.getByLabel('Email')).toBeVisible()
})

test('backup: export, then restore by replacing', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Show sticker positions' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export backup' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^blind-learner-\d{4}-\d\d-\d\d\.json$/)
  const buffer = await readFile(await download.path())
  await page.getByRole('switch', { name: 'Show sticker positions' }).click()
  await page.getByRole('radio', { name: '2R' }).check()

  const restore = async (file: Buffer) => {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: 'Restore from backup' }).click(),
    ])
    await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: file })
  }
  await restore(Buffer.from('{"hello":1}'))
  await expect(page.getByText('This file is not a Blind Learner backup.')).toBeVisible()
  await restore(buffer)
  await page.getByRole('radio', { name: /Replace everything/ }).check()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Replace', exact: true }).click()
  await expect(page.getByText('Backup restored.')).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Show sticker positions' })).toBeChecked()
  await expect(page.getByRole('radio', { name: 'r', exact: true })).toBeChecked()
})
