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
    /** Refuses to send emails, like the real service does for a minute after one. */
    isLimited: false,
    /** The account was deleted, and its address invited again. */
    isReissued: false,
    emails: [] as string[],
    /** Accounts are invite-only: other addresses are refused like Supabase does with sign-ups off. */
    invited: new Set(['cuber@example.com']),
    records: new Map<string, Change & { rev: number }>(),
    /** The data of everyone else, by address. */
    others: new Map<string, Map<string, Change & { rev: number }>>(),
    recordsOf(email: string) {
      if (email === 'cuber@example.com') return service.records
      if (!service.others.has(email)) service.others.set(email, new Map())
      return service.others.get(email)!
    },
    rev: 0,
    async connect(context: BrowserContext) {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
      await context.route(/\/(auth|rest)\/v1\//, async (route) => {
        const request = route.request()
        const url = new URL(request.url())
        const json = (body: unknown, status = 200) => route.fulfill({ status, json: body, headers })
        /** The token is the address, so that the fake knows whose data is asked for. */
        const session = (email: string) => {
          const id = service.isReissued ? '22222222-2222-4222-8222-222222222222' : email === 'cuber@example.com' ? '11111111-1111-4111-8111-111111111111' : `id of ${email}`
          const user = { id, aud: 'authenticated', email }
          return json({ access_token: `a.${btoa(email)}.c`, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user })
        }
        const records = () => service.recordsOf(atob((request.headers().authorization ?? '').split('.')[1]))
        if (request.method() === 'OPTIONS') return json({})
        if (service.isDown) return json({ message: 'down' }, 503)
        if (url.pathname.endsWith('/otp')) {
          const { create_user, ...body } = request.postDataJSON()
          // Like the real service, which keeps addresses in lower case.
          const email = body.email.toLowerCase()
          if (create_user !== false) return json({ msg: 'The app must not create accounts' }, 400)
          if (!service.invited.has(email)) {
            return json({ code: 422, error_code: 'otp_disabled', msg: 'Signups not allowed for otp' }, 422)
          }
          if (service.isLimited) return json({ code: 429, error_code: 'over_email_send_rate_limit', msg: 'Too many' }, 429)
          service.emails.push(email)
          return json({})
        }
        if (url.pathname.endsWith('/verify')) {
          const { email, token } = request.postDataJSON()
          if (token !== '123456') return json({ error_code: 'otp_expired', msg: 'Token has expired or is invalid' }, 403)
          return session(email.toLowerCase())
        }
        // The link in the email. Here its code is the address.
        if (url.pathname.endsWith('/token') && url.searchParams.get('grant_type') === 'pkce') {
          const { auth_code } = request.postDataJSON()
          return auth_code.includes('@') ? session(auth_code) : json({ error_code: 'flow_state_not_found', msg: 'invalid' }, 404)
        }
        if (url.pathname.endsWith('/push_records')) {
          for (const change of request.postDataJSON().changes as Change[]) {
            const key = `${change.kind}/${change.id}`
            const saved = records().get(key)
            if (!saved || change.updatedAt > saved.updatedAt) records().set(key, { ...change, rev: ++service.rev })
          }
          return json(null)
        }
        if (url.pathname.endsWith('/records')) {
          const after = Number(url.searchParams.get('rev')!.replace('gt.', ''))
          return json([...records().values()].filter(({ rev }) => rev > after).sort((a, b) => a.rev - b.rev))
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
    await page.getByRole('link', { name: 'I have an account' }).click()
    return page
  }

  const phone = await open()
  // A mistyped code can be corrected; the address survives a reload.
  await phone.getByLabel('Email').fill('cuber@example.com')
  await phone.getByRole('button', { name: 'Send me an email' }).click()
  await expect(phone.getByLabel('Enter the 6-digit code we sent to cuber@example.com')).toBeFocused()
  // Opened again, also after a look at the welcome page.
  await phone.goto('/')
  await expect(phone).toHaveURL('/login')
  await expect(phone.getByLabel('Enter the 6-digit code we sent to cuber@example.com')).toBeVisible()
  await phone.getByRole('link', { name: 'Back' }).click()
  await expect(phone.getByRole('link', { name: 'Get started' })).toBeVisible()
  await phone.reload()
  await expect(phone).toHaveURL('/login')
  await expect(phone.getByLabel('Enter the 6-digit code we sent to cuber@example.com')).toBeVisible()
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
  await expect(laptop).toHaveURL('/welcome')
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

test('a new device waits for the settings in the account before the setup', { tag: '@phone' }, async ({ page, context }) => {
  const service = fakeService()
  service.records.set('setting/letters', { kind: 'setting', id: 'letters', data: 'ABCDEFGHIJKLMNOPQRSTUVWZ', deleted: false, updatedAt: 1, rev: 1 })
  await service.connect(context)
  await page.goto('/login')
  await page.getByLabel('Email').fill('cuber@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  // Only the data is unavailable; the login itself works.
  let isDataDown = true
  await context.route(/\/rest\/v1\//, (route) => (isDataDown ? route.fulfill({ status: 503, json: {}, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }) : route.fallback()))
  await page.getByLabel(/6-digit code/).fill('123456')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('alert')).toContainText('your data could not be loaded yet')
  for (const path of ['/setup', '/']) {
    await page.goto(path)
    await expect(page).toHaveURL('/login')
    await expect(page.getByRole('alert')).toContainText('your data could not be loaded yet')
  }
  isDataDown = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: /^Good (morning|afternoon|evening)$/, level: 1 })).toBeVisible()
  expect(service.records.get('setting/letters')?.data).toBe('ABCDEFGHIJKLMNOPQRSTUVWZ')
})

test('letters from an unfinished setup do not replace the ones in the account', { tag: '@phone' }, async ({ page, context }) => {
  const service = fakeService()
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWZ'
  service.records.set('setting/letters', { kind: 'setting', id: 'letters', data: letters, deleted: false, updatedAt: 1, rev: ++service.rev })
  await service.connect(context)
  await page.goto('/')
  await page.getByRole('link', { name: 'Get started' }).click()
  await page.getByRole('button', { name: 'Change letters' }).click()
  await page.getByRole('textbox', { name: 'Letter for Speffz A' }).fill('Y')
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('link', { name: 'I have an account' }).click()
  await logIn(page)
  await expect(page.getByRole('heading', { name: /^Good /, level: 1 })).toBeVisible()
  await page.goto('/settings')
  await expect(status(page)).toContainText('Synced ·')
  await expect(page.getByRole('link', { name: 'Letter scheme' })).toContainText('Speffz, 1 letter changed')
  expect(service.records.get('setting/letters')?.data).toBe(letters)
})

test('letters from an unfinished setup reach an empty account, and the setup goes on with them', { tag: '@phone' }, async ({ page, context }) => {
  const service = fakeService()
  await service.connect(context)
  await page.goto('/')
  await page.getByRole('link', { name: 'Get started' }).click()
  await page.getByRole('button', { name: 'Change letters' }).click()
  await page.getByRole('textbox', { name: 'Letter for Speffz X' }).fill('Z')
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('link', { name: 'I have an account' }).click()
  await logIn(page)
  await expect(page).toHaveURL('/setup')
  await expect(page.getByText('Speffz, 1 letter changed')).toBeVisible()
  await expect.poll(() => service.records.get('setting/letters')?.data).toBe('ABCDEFGHIJKLMNOPQRSTUVWZ')
  // Also when the app is opened again before the setup is finished.
  await page.goto('/')
  await expect(page).toHaveURL('/setup')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('radiogroup', { name: 'Wings' }).getByRole('radio', { name: 'None' })).toBeChecked()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Start learning' }).click()
  await expect(page.getByRole('heading', { name: /^Good /, level: 1 })).toBeVisible()
})

test('a login that expired before the first data can be skipped', { tag: '@phone' }, async ({ page, context }) => {
  await fakeService().connect(context)
  await context.route(/\/rest\/v1\//, (route) => route.fulfill({ status: 503, json: {}, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }))
  await page.goto('/login')
  await logIn(page)
  await expect(page.getByRole('alert')).toContainText('your data could not be loaded yet')
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key !== 'blind-learner:device') localStorage.removeItem(key)
  })
  await page.goto('/')
  await expect(page).toHaveURL('/login')
  await expect(page.getByLabel('Email')).toBeVisible()
  await page.getByRole('button', { name: 'Continue without an account' }).click()
  await expect(page).toHaveURL('/setup')
  await page.goto('/')
  await expect(page).toHaveURL('/welcome')
})

test('restored words stay when the first login cannot load the account and is skipped', { tag: '@phone' }, async ({ page, context }) => {
  const service = fakeService()
  await service.connect(context)
  await context.route(/\/rest\/v1\//, (route) => route.fulfill({ status: 503, json: {}, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }))
  await page.goto('/')
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore a backup' }).click()])
  const records = [{ kind: 'pair', id: 'AB', data: { word: 'abbey' }, updatedAt: 5 }]
  const backup = { app: 'blind-learner', schemaVersion: 1, exportedAt: '2026-01-01T00:00:00Z', records }
  await chooser.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) })
  await expect(page).toHaveURL('/setup')
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('link', { name: 'I have an account' }).click()
  await logIn(page)
  await expect(page.getByRole('alert')).toContainText('your data could not be loaded yet')
  await page.getByRole('button', { name: 'Continue without an account' }).click()
  await expect(page).toHaveURL('/setup')
  await page.goto('/pairs')
  await expect(page.getByText('abbey')).toBeVisible()
})

test('a new device reaches the setup when the account holds pairs but no settings', { tag: '@phone' }, async ({ page, context }) => {
  const service = fakeService()
  service.records.set('pair/AB', { kind: 'pair', id: 'AB', data: { word: 'abbey' }, deleted: false, updatedAt: 1, rev: ++service.rev })
  await service.connect(context)
  await page.goto('/login')
  await logIn(page)
  await expect(page).toHaveURL('/setup')
  // They used the app before and accepted the default methods, so those stay.
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('radiogroup', { name: 'Wings' }).getByRole('radio', { name: 'r2' })).toBeChecked()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('main')).not.toContainText('None')
  await page.getByRole('button', { name: 'Start learning' }).click()
  await page.goto('/settings')
  await expect(page.getByRole('link', { name: 'Active methods' })).toContainText('Wings: r2')
  await expect.poll(() => service.records.get('setting/active')?.data).toMatchObject({ wing: 'r2', xcenter: 'u2', tcenter: 'u2' })
})

test('a device used before keeps its methods when a newly set up device was in the account first', { tag: '@phone' }, async ({ page, context }) => {
  const none = { edge: 'op', corner: 'op', wing: 'none', xcenter: 'none', tcenter: 'none' }
  const service = fakeService()
  const setUpElsewhere = () =>
    service.records.set('setting/active', { kind: 'setting', id: 'active', data: none, deleted: false, updatedAt: 1, rev: ++service.rev })
  setUpElsewhere()
  await service.connect(context)
  await page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device')) localStorage.setItem('blind-learner:device', '{"language":"en","setupDone":true}')
  })
  await page.goto('/login')
  await logIn(page)
  await expect(page.getByRole('heading', { name: /^Good /, level: 1 })).toBeVisible()
  await expect.poll(() => service.records.get('setting/active')?.data).toMatchObject({ wing: 'r2', xcenter: 'u2', tcenter: 'u2' })

  // The same for a device that was already logged in when it got this version: nothing stored, and "none" waits in the account.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('blind-learner')
        opening.onerror = () => reject(opening.error)
        opening.onsuccess = () => {
          const change = opening.result.transaction('records', 'readwrite')
          change.objectStore('records').delete(['setting', 'active'])
          change.oncomplete = () => {
            opening.result.close()
            resolve()
          }
        }
      }),
  )
  setUpElsewhere()
  await page.goto('/settings')
  await expect(status(page)).toContainText('Synced ·')
  await expect.poll(() => service.records.get('setting/active')?.data).toMatchObject({ wing: 'r2', xcenter: 'u2', tcenter: 'u2' })
  await expect(page.getByRole('link', { name: 'Active methods' })).toContainText('Wings: r2')
})

test('cancelling a restore while it waits for the account changes nothing', { tag: '@phone' }, async ({ page, context }) => {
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

test('after sending, the page asks for the code right away and explains the link', async ({ page, context }) => {
  const service = fakeService()
  await service.connect(context)
  await page.clock.install()
  await page.goto('/login')
  await expect(page.getByText('We email you a 6-digit code. No password needed. Accounts are invite-only for now.')).toBeVisible()
  await page.getByLabel('Email').fill('cuber@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
  const code = page.getByLabel('Enter the 6-digit code we sent to cuber@example.com')
  await expect(code).toBeFocused()
  await expect(page.getByText('Or open the link from the email in this same browser.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'I have a code' })).toHaveCount(0)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  await page.clock.fastForward(61_000)
  await page.getByRole('button', { name: 'Send a new email' }).click()
  await expect(page.getByRole('button', { name: /New email in \d+ s/ })).toBeDisabled()
  await expect(code).toBeFocused()
  expect(service.emails).toEqual(['cuber@example.com', 'cuber@example.com'])

  await page.getByRole('button', { name: 'Change email' }).click()
  await expect(page.getByLabel('Email')).toBeFocused()
  await expect(page.getByLabel('Email')).toHaveValue('cuber@example.com')

  // A link that failed keeps the address, so a new email is one tap away.
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(code).toBeVisible()
  await page.goto('/login?error=access_denied&error_code=otp_expired')
  await expect(page.getByRole('alert')).toContainText('already used, or too old')
  await expect(page.getByRole('alert')).toContainText('If you asked from the home-screen app, enter the 6-digit code there')
  await expect(code).toBeVisible()

  // The message is about the old link, so it does not come back after a new email.
  await page.clock.fastForward(61_000)
  await page.getByRole('button', { name: 'Send a new email' }).click()
  await expect(page).toHaveURL('/login')
  await expect(code).toBeFocused()
  await page.reload()
  await expect(code).toBeVisible()
  await expect(page.getByRole('alert')).toBeHidden()
})

test('an address without an invite is told so, and nothing waits for a code', async ({ page, context }) => {
  const service = fakeService()
  await service.connect(context)
  await page.goto('/login')
  await page.getByLabel('Email').fill('stranger@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'Accounts are invite-only for now, and this address has none. The whole app works without an account.',
  )
  await expect(page.getByLabel('Email')).toHaveValue('stranger@example.com')
  await expect(page.getByLabel(/6-digit code/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /New email in/ })).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('blind-learner:login'))).toBeNull()
  await expect(page.getByRole('button', { name: 'Continue without an account' })).toHaveCount(1)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.reload()
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByLabel(/6-digit code/)).toHaveCount(0)
  expect(service.emails).toEqual([])
})

for (const language of ['en', 'bg'] as const) {
  test(`after a refused address, the way on is the filled button in sight: ${language}`, async ({ page, context }) => {
    const service = fakeService()
    await service.connect(context)
    await page.addInitScript((language) => localStorage.setItem('blind-learner:device', JSON.stringify({ language, setupDone: true })), language)
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/login')
    const text =
      language === 'en'
        ? { email: 'Email', send: 'Send me an email', skip: 'Continue without an account', hint: 'We email you a 6-digit code.', tooMany: 'Too many attempts.' }
        : { email: 'Имейл', send: 'Изпрати ми имейл', skip: 'Продължи без акаунт', hint: 'Ще ти изпратим 6-цифрен код', tooMany: 'Твърде много опити.' }
    const email = page.getByLabel(text.email)
    const [send, skip] = [page.getByRole('button', { name: text.send }), page.getByRole('button', { name: text.skip })]
    const look = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('main button, main input, main p')].map((element) => {
          const { top, left, width, height } = element.getBoundingClientRect()
          return [element.textContent, Math.round(top + scrollY), left, width, height, getComputedStyle(element).backgroundColor]
        }),
      )
    await email.fill('stranger@example.co')
    const before = await look()
    const colour = (button: typeof send) => button.evaluate((element) => getComputedStyle(element).backgroundColor)
    const filled = await colour(send)
    await email.fill('stranger@example.com')
    await send.click()
    await expect(page.getByRole('alert')).not.toBeEmpty()
    expect(await page.evaluate(() => scrollY)).toBe(0)
    const [message, way, again] = await Promise.all([page.getByRole('alert').boundingBox(), skip.boundingBox(), send.boundingBox()])
    expect(way!.y - (message!.y + message!.height)).toBeLessThanOrEqual(24)
    expect(way!.y).toBeGreaterThan(message!.y + message!.height)
    expect(way!.y + way!.height).toBeLessThanOrEqual(640)
    expect(again!.y).toBeGreaterThan(way!.y + way!.height)
    await expect(skip).toHaveCount(1)
    expect([await colour(skip), await colour(send)]).toEqual([filled, 'rgba(0, 0, 0, 0)'])
    await expect(page.getByText(text.hint)).toHaveCount(0)

    // Another address: as before.
    await email.fill('stranger@example.co')
    await expect(page.getByText(text.hint)).toBeVisible()
    expect(await look()).toEqual(before)

    // Another reason keeps its own message, and the buttons their places.
    service.invited.add('cuber@example.com')
    service.isLimited = true
    await email.fill('cuber@example.com')
    await send.click()
    await expect(page.getByRole('alert')).toContainText(text.tooMany)
    expect([await colour(send), await colour(skip)]).toEqual([filled, 'rgba(0, 0, 0, 0)'])
  })
}

test('a double tap on "Send me an email" does not go on without an account', async ({ page, context }) => {
  await fakeService().connect(context)
  await page.addInitScript(() => localStorage.setItem('blind-learner:device', '{"language":"en","setupDone":true}'))
  await page.goto('/login')
  await page.getByLabel('Email').fill('stranger@example.com')
  /** Presses the first button, and the other one as soon as the message has moved it under the finger. */
  const doubleTap = () =>
    page.evaluate(async () => {
      const button = (name: string) => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === name)!
      button('Send me an email').click()
      await new Promise<void>((resolve) => {
        const check = () => (document.querySelector('[role=alert]')!.textContent && button('Send me an email') ? resolve() : requestAnimationFrame(check))
        requestAnimationFrame(check)
      })
      button('Continue without an account').click()
    })
  await doubleTap()
  await page.waitForTimeout(600)
  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('alert')).toContainText('this address has none')

  // Asking again leaves the buttons where they are, so a double tap stays on the same one.
  const skip = page.getByRole('button', { name: 'Continue without an account' })
  const place = await skip.boundingBox()
  await page.evaluate(() => {
    const alert = document.querySelector('[role=alert]')!
    new MutationObserver((changes) => {
      if (changes.some(({ addedNodes }) => addedNodes.length)) alert.setAttribute('data-again', alert.textContent)
    }).observe(alert, { childList: true })
  })
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  await context.route(/\/auth\/v1\/otp/, async (route) => {
    await gate
    await route.fallback()
  })
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(page.getByRole('button', { name: 'One moment…' })).toBeVisible()
  expect(await skip.boundingBox()).toEqual(place)
  release()
  await expect(page.getByRole('button', { name: 'Send me an email' })).toBeVisible()
  expect(await skip.boundingBox()).toEqual(place)
  // The message is new for screen readers.
  await expect(page.getByRole('alert')).toHaveAttribute('data-again', /this address has none/)

  await skip.click()
  await expect(page).toHaveURL('/')
})

test('a refusal is not shown for an address that was not sent', { tag: '@phone' }, async ({ page, context }) => {
  await fakeService().connect(context)
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  await context.route(/\/auth\/v1\/otp/, async (route) => {
    await gate
    await route.fallback()
  })
  await page.goto('/login')
  await page.getByLabel('Email').fill('stranger@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await page.getByLabel('Email').fill('cuber@example.com')
  await expect(page.getByRole('button', { name: 'One moment…' })).toBeVisible()
  release()
  await expect(page.getByRole('button', { name: 'Send me an email' })).toBeVisible()
  await expect(page.getByRole('alert')).toBeHidden()
  await expect(page.getByLabel('Email')).toHaveValue('cuber@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(page.getByLabel(/6-digit code/)).toBeFocused()
})

test('in the home-screen app, the page says to use the code', { tag: '@phone' }, async ({ page, context }) => {
  await fakeService().connect(context)
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await page.goto('/login')
  await page.getByLabel('Email').fill('cuber@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(page.getByLabel(/6-digit code/)).toBeFocused()
  await expect(page.getByText("The link in the email opens your browser and won't log you in to this app, so use the code.")).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText('this same browser')
  await expect(page.getByRole('main')).not.toContainText('address bar')
})

test('a link that did not work says why and offers a new email', { tag: '@phone' }, async ({ page, context }) => {
  await fakeService().connect(context)
  await page.goto('/login?code=from-another-browser')
  await expect(page.getByRole('alert')).toContainText('opened in a different browser')
  await page.goto('/login#error=access_denied&error_code=otp_expired')
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('opened in a different browser')
  await expect(page.getByLabel('Email')).toBeVisible()
})

/** Everything in the database of the device, as text. */
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const opening = indexedDB.open('blind-learner')
        opening.onerror = () => reject(opening.error)
        opening.onsuccess = () => {
          const reading = opening.result.transaction(['records', 'meta'])
          const [records, meta] = [reading.objectStore('records').getAll(), reading.objectStore('meta').getAll()]
          reading.oncomplete = () => {
            opening.result.close()
            resolve(JSON.stringify([records.result, meta.result]))
          }
        }
      }),
  )
async function addWord(page: Page, pair: string, word: string) {
  await page.goto(`/pairs/${pair}`)
  await page.getByLabel('Word', { exact: true }).fill(word)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(() => stored(page)).toContain(word)
}
/** Data of cuber@example.com, logged out with "Keep data on this device". `unsent` words are in no account. */
async function keepData(page: Page, context: BrowserContext, unsent: Record<string, string>) {
  const service = fakeService()
  service.invited.add('ben@example.com')
  await service.connect(context)
  await page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device')) localStorage.setItem('blind-learner:device', '{"language":"en","setupDone":true}')
  })
  await page.goto('/login')
  await logIn(page)
  await expect(page).toHaveURL('/')
  await addWord(page, 'AB', 'abbey')
  await expect.poll(() => service.records.has('pair/AB')).toBe(true)
  await page.goto('/settings')
  await expect(status(page)).toContainText('Synced ·')
  await expect.poll(async () => await stored(page)).not.toContain('"dirty":1')
  await page.getByRole('button', { name: 'Log out' }).click()
  await page.getByRole('checkbox', { name: 'Keep data on this device' }).check()
  await page.getByRole('dialog').getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByRole('link', { name: /^Log in/ })).toBeVisible()
  for (const [pair, word] of Object.entries(unsent)) await addWord(page, pair, word)
  await page.goto('/login')
  service.emails.length = 0
  return service
}
const question = (page: Page) => page.getByRole('dialog', { name: 'Log in' })
async function askFor(page: Page, email: string) {
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send me an email' }).click()
}

test('a login with another address asks first, and "Cancel" changes nothing', async ({ page, context }) => {
  const service = await keepData(page, context, { AC: 'acid', AD: 'adder' })
  const before = await stored(page)
  await askFor(page, 'ben@example.com')
  const dialog = question(page)
  await expect(dialog).toContainText('This device has data of cuber@example.com. When you log in, it is removed from this device.')
  await expect(dialog).toContainText('2 changes are in no account and will be lost. The rest is saved in that account.')
  await expect(dialog).toHaveAccessibleDescription(/^This device has data of cuber@example\.com\..*saved in that account\.$/)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

  // With the keyboard only: the focus is not on the button that removes.
  const download = dialog.getByRole('button', { name: 'Download backup' })
  await expect(download).toBeFocused()
  const [file] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')])
  expect(JSON.parse(await readFile(await file.path(), 'utf8')).records).toHaveLength(JSON.parse(before)[0].length)
  await expect(dialog.getByRole('status')).toHaveText('To get it back, log in with cuber@example.com and restore the file with Merge.')
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Continue' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByLabel('Email')).toHaveValue('ben@example.com')

  await page.getByRole('button', { name: 'Send me an email' }).click()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
  expect(service.emails).toEqual([])
  expect(await stored(page)).toBe(before)

  // The first address is not asked, and sends what was not sent.
  await logIn(page, 'Cuber@example.com')
  await expect(page).toHaveURL('/')
  await expect.poll(() => [service.records.has('pair/AC'), service.records.has('pair/AD')]).toEqual([true, true])
})

test('the question fits at 360 px with its buttons stacked, and says when the backup could not be made', async ({ page, context }) => {
  await keepData(page, context, {})
  await askFor(page, 'ben@example.com')
  await page.setViewportSize({ width: 360, height: 640 })
  await expect(question(page).getByRole('button')).toHaveCount(3)
  const boxes = await question(page).getByRole('button').evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON()))
  expect(boxes).toHaveLength(3)
  for (const [i, box] of boxes.entries()) {
    expect(box).toMatchObject({ left: boxes[0].left, width: boxes[0].width })
    expect(box.right).toBeLessThanOrEqual(360)
    if (i) expect(box.top).toBeGreaterThanOrEqual(boxes[i - 1].bottom)
  }
  await page.evaluate(() => {
    URL.createObjectURL = () => {
      throw new Error('blocked')
    }
  })
  await question(page).getByRole('button', { name: 'Download backup' }).click()
  await expect(question(page).getByRole('status')).toHaveText('The backup could not be made. Try again.')
})

for (const email of ['ben@example.com', 'cuber@example.com']) {
  test(`what was left on the pages is forgotten in every tab when a login replaces the data, and only then: ${email}`, async ({ page, context }) => {
    await keepData(page, context, {})
    const tab = await context.newPage()
    const search = (at: Page) => at.getByRole('searchbox')
    for (const each of [page, tab]) {
      await each.goto('/pairs')
      await search(each).fill('abbey')
      await each.locator('#pair-AB').click()
      await expect(each).toHaveURL('/pairs/AB')
    }
    await page.goto('/login')
    const left = (at: Page) => at.evaluate(() => JSON.stringify({ ...sessionStorage }))
    for (const each of [page, tab]) expect(await left(each)).toContain('abbey')
    if (email === 'cuber@example.com') await logIn(page)
    else {
      await askFor(page, email)
      await question(page).getByRole('button', { name: 'Continue' }).click()
      await page.getByLabel(/6-digit code/).fill('123456')
      await page.getByRole('button', { name: 'Log in' }).click()
    }
    await expect(page).toHaveURL('/')
    for (const each of [page, tab]) {
      if (email === 'cuber@example.com') expect(await left(each)).toContain('abbey')
      else await expect.poll(() => left(each)).not.toContain('abbey')
      await each.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pairs' }).click()
      await expect(each).toHaveURL('/pairs')
      await expect(search(each)).toHaveValue(email === 'cuber@example.com' && each === tab ? 'abbey' : '')
      if (email !== 'cuber@example.com') expect(await left(each)).not.toContain('abbey')
    }
  })
}

for (const way of ['code', 'link'] as const) {
  test(`after "Continue", the ${way} logs in without asking again, also after a reload`, { tag: '@phone' }, async ({ page, context }) => {
    const service = await keepData(page, context, way === 'code' ? { AC: 'acid' } : {})
    await askFor(page, 'ben@example.com')
    await expect(question(page)).toContainText(
      way === 'code' ? '1 change is in no account and will be lost. The rest is saved in that account.' : 'Your data is saved in that account.',
    )
    await question(page).getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByLabel(/6-digit code/)).toBeFocused()
    expect(service.emails).toEqual(['ben@example.com'])
    await page.reload()
    await expect(page.getByLabel(/6-digit code/)).toBeVisible()
    expect(await stored(page)).toContain('abbey')

    if (way === 'code') {
      // A login that fails removes nothing.
      const code = page.getByLabel(/6-digit code/)
      await code.fill('999999')
      await page.getByRole('button', { name: 'Log in' }).click()
      await expect(page.getByRole('alert')).toHaveText('This code is wrong or no longer valid.')
      service.isDown = true
      await code.fill('123456')
      await page.getByRole('button', { name: 'Log in' }).click()
      await expect(page.getByRole('alert')).toContainText('does not answer')
      expect(await stored(page)).toContain('acid')
      service.isDown = false
      await page.getByRole('button', { name: 'Log in' }).click()
      await expect(page).toHaveURL('/')
    } else {
      // In another tab, as mail apps do. The first one follows.
      const tab = await context.newPage()
      await tab.goto('/login?code=ben@example.com')
      await expect(tab).toHaveURL('/')
      await expect(page).toHaveURL('/')
    }
    await expect.poll(() => stored(page)).not.toContain('abbey')
    expect(service.records.get('pair/AB')).toMatchObject({ deleted: false })
    expect(service.others.get('ben@example.com')?.has('pair/AB') ?? false).toBe(false)
    expect(await page.evaluate(() => localStorage.getItem('blind-learner:login'))).toBeNull()
    await page.goto('/settings')
    await expect(page.getByRole('main')).toContainText('ben@example.com')
  })

  test(`a word added after the answer: the ${way} removes nothing, and the app asks again`, { tag: '@phone' }, async ({ page, context }) => {
    const service = await keepData(page, context, {})
    await askFor(page, 'ben@example.com')
    await question(page).getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByLabel(/6-digit code/)).toBeVisible()
    const tab = await context.newPage()
    await addWord(tab, 'AC', 'acid')
    const before = await stored(page)
    if (way === 'code') {
      await page.getByLabel(/6-digit code/).fill('123456')
      await page.getByRole('button', { name: 'Log in' }).click()
    } else {
      await page.goto('/login?code=ben@example.com')
    }
    await expect(question(page)).toContainText('1 change is in no account and will be lost.')
    // The dialog follows the other tab.
    await addWord(tab, 'AD', 'adder')
    await expect(question(page)).toContainText('2 changes are in no account and will be lost.')
    await tab.close()
    expect(await stored(page)).toContain('abbey')
    expect(before).toContain('acid')
    expect(await page.evaluate(() => [localStorage.getItem('blind-learner:auth'), localStorage.getItem('blind-learner:login')])).toEqual([null, null])
    expect(service.emails).toEqual(['ben@example.com'])

    await question(page).getByRole('button', { name: 'Continue' }).click()
    await page.getByLabel(/6-digit code/).fill('123456')
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(page).toHaveURL('/')
    expect(service.emails).toEqual(['ben@example.com', 'ben@example.com'])
    await expect.poll(() => stored(page)).not.toContain('acid')
  })
}

for (const way of ['code', 'link'] as const) {
  test(`after an expired login, the answer survives a lost connection: ${way}`, { tag: '@phone' }, async ({ page, context }) => {
    const service = await keepData(page, context, {})
    await logIn(page)
    await expect(page).toHaveURL('/')
    await page.goto('/settings')
    await expect(status(page)).toContainText('Synced ·')
    await page.evaluate(() => localStorage.removeItem('blind-learner:auth'))
    await page.goto('/login')
    await askFor(page, 'ben@example.com')
    await question(page).getByRole('button', { name: 'Continue' }).click()
    const code = page.getByLabel(/6-digit code/)
    await expect(code).toBeVisible()
    const waiting = () => page.evaluate(() => localStorage.getItem('blind-learner:login'))
    const before = await waiting()
    for (const isOffline of [true, false]) {
      await context.setOffline(isOffline)
      // Long enough for the page to have left.
      await page.waitForTimeout(700)
      await expect(page).toHaveURL('/login')
      await expect(code).toBeVisible()
      expect(await waiting()).toBe(before)
    }
    expect(await stored(page)).toContain('abbey')
    if (way === 'code') {
      await code.fill('123456')
      await page.getByRole('button', { name: 'Log in' }).click()
    } else {
      await page.goto('/login?code=ben@example.com')
    }
    await expect(page).toHaveURL('/')
    await expect.poll(() => stored(page)).not.toContain('abbey')
    expect(await waiting()).toBeNull()
    expect(service.emails.at(-1)).toBe('ben@example.com')
  })
}

test('an address that belongs to a new account: nothing counts as saved', { tag: '@phone' }, async ({ page, context }) => {
  const service = await keepData(page, context, {})
  service.isReissued = true
  service.records.clear()
  const total = (JSON.parse(await stored(page))[0] as unknown[]).length
  await logIn(page)
  await expect(question(page)).toContainText('This device has data of cuber@example.com.')
  await expect(question(page)).toContainText(`${total} change`)
  await expect(question(page)).not.toContainText('saved')
  await question(page).getByRole('button', { name: 'Download backup' }).click()
  await expect(question(page).getByRole('status')).toHaveText('To get it back, log in with cuber@example.com and restore the file with Merge.')
  // The service refuses the next email at first. Trying again does not ask again.
  service.isLimited = true
  await question(page).getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alert')).toHaveText('Too many attempts. Wait a while, then try again.')
  expect(await stored(page)).toContain('abbey')
  service.isLimited = false
  await logIn(page)
  await expect(page).toHaveURL('/')
  await expect.poll(() => stored(page)).not.toContain('abbey')
})

test('a refused email after the question does not bring it back', { tag: '@phone' }, async ({ page, context }) => {
  const service = await keepData(page, context, {})
  service.isLimited = true
  await askFor(page, 'ben@example.com')
  await question(page).getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alert')).toHaveText('Too many attempts. Wait a while, then try again.')
  service.isLimited = false
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(page.getByLabel(/6-digit code/)).toBeVisible()
  await expect(question(page)).toHaveCount(0)
})

/** Logged in with the data of `keepData`, then the login ends. */
async function expire(page: Page) {
  await logIn(page)
  await expect(page).toHaveURL('/')
  await page.goto('/settings')
  await expect(status(page)).toContainText('Synced ·')
  await page.evaluate(() => localStorage.removeItem('blind-learner:auth'))
}

test('after an expired login, the cloud on Home is a button with text, and nothing moves', async ({ page, context }) => {
  await keepData(page, context, {})
  await logIn(page)
  await expect(page).toHaveURL('/')
  await page.setViewportSize({ width: 360, height: 640 })
  /** Everything on the page but the cloud. */
  const places = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('header, h1, header a[href="/settings"], main, main *')].map((element) => {
        const { top, left, right, bottom } = element.getBoundingClientRect()
        // The title gives the button some of its empty space.
        return element.tagName === 'H1' ? [top, left, bottom] : [top, left, right, bottom]
      }),
    )
  for (const [language, name, titles] of [
    ['en', 'Log in again', ['Good morning', 'Good afternoon', 'Good evening']],
    ['bg', 'Влез отново', ['Добро утро', 'Добър ден', 'Добър вечер']],
  ] as const) {
    await changeDevice(page, { language })
    await page.reload()
    const cloud = page.locator('header button')
    await expect(cloud).toHaveAccessibleName(language === 'en' ? 'Synced' : 'Синхронизирано')
    await expect(page.getByRole('main').getByRole('link').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const before = await places()
    const auth = await page.evaluate(() => localStorage.getItem('blind-learner:auth')!)
    await page.evaluate(() => localStorage.removeItem('blind-learner:auth'))
    await cloud.click()
    const button = page.getByRole('banner').getByRole('link', { name, exact: true })
    await expect(button).toHaveText(name)
    await expect(cloud).toHaveCount(0)
    expect(await places()).toEqual(before)
    // Every greeting has space next to it, on one line.
    for (const title of titles) {
      const fits = await page.getByRole('heading', { level: 1 }).evaluate((heading, title) => {
        const old = heading.textContent
        heading.textContent = title
        const range = document.createRange()
        range.selectNodeContents(heading)
        const [text, link, gear] = [range, ...document.querySelectorAll('header a')].map((part) => part.getBoundingClientRect())
        const found = { lines: range.getClientRects().length, isFree: text.right <= link.left, isInOrder: link.right <= gear.left, gear: gear.right <= innerWidth, height: link.height }
        heading.textContent = old
        return found
      }, title)
      expect(fits, title).toEqual({ lines: 1, isFree: true, isInOrder: true, gear: true, height: 44 })
    }
    // Very large text does not make the page wider than the screen.
    const width = await page.evaluate((titles) => {
      const [root, heading] = [document.documentElement, document.querySelector('h1')!]
      const old = heading.textContent
      root.style.fontSize = '24px'
      const widths = titles.map((title) => {
        heading.textContent = title
        return root.scrollWidth
      })
      root.style.fontSize = ''
      heading.textContent = old
      return Math.max(...widths)
    }, titles)
    expect(width).toBe(360)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    if (language === 'bg') {
      await button.click()
      await expect(page).toHaveURL('/login')
      await expect(page.getByLabel('Имейл')).toHaveValue('cuber@example.com')
    }
    await page.evaluate((auth) => localStorage.setItem('blind-learner:auth', auth), auth)
  }
})

test('after an expired login, the known address is filled in and logs in without a question', { tag: '@phone' }, async ({ page, context }) => {
  const service = await keepData(page, context, {})
  // After a logout that keeps the data, it is not.
  await page.waitForTimeout(500)
  await expect(page.getByLabel('Email')).toHaveValue('')
  await expire(page)
  await addWord(page, 'AC', 'acid')
  await page.goto('/login')
  const email = page.getByLabel('Email')
  await expect(email).toHaveValue('cuber@example.com')

  // It can be changed, also to nothing, and stays that way when the login is checked again.
  await email.fill('')
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await page.waitForTimeout(500)
  await expect(email).toHaveValue('')

  service.emails.length = 0
  await page.reload()
  await expect(email).toHaveValue('cuber@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(page.getByLabel(/6-digit code/)).toBeFocused()
  await expect(question(page)).toHaveCount(0)
  expect(service.emails).toEqual(['cuber@example.com'])
  await page.getByLabel(/6-digit code/).fill('123456')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL('/')
  await expect.poll(() => service.records.has('pair/AC')).toBe(true)
})

test('the known address never replaces what was typed, or the address that waits for its code', { tag: '@phone' }, async ({ page, context }) => {
  await keepData(page, context, {})
  await expire(page)
  // The check of the login ends only after the typing.
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  await context.route(/\/assets\/backend-.*\.js/, async (route) => {
    await gate
    await route.continue()
  })
  await page.goto('/login')
  const email = page.getByLabel('Email')
  await expect(email).toHaveValue('')
  // Only the focus, then the known address, then the typing.
  await email.focus()
  release()
  const tab = await context.newPage()
  await tab.goto('/login')
  await expect(tab.getByLabel('Email')).toHaveValue('cuber@example.com')
  await tab.close()
  await page.waitForTimeout(500)
  await page.keyboard.type('ben@')
  await expect(email).toHaveValue('ben@')

  await askFor(page, 'ben@example.com')
  await question(page).getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByLabel(/6-digit code/)).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Enter the 6-digit code we sent to ben@example.com')).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Change email' }).click()
  await expect(email).toHaveValue('ben@example.com')
})

test('a logout while the login has expired leaves no address on the login page', { tag: '@phone' }, async ({ page, context }) => {
  await keepData(page, context, {})
  await expire(page)
  await page.goto('/login')
  await expect(page.getByLabel('Email')).toHaveValue('cuber@example.com')
  await page.getByRole('button', { name: 'Send me an email' }).click()
  await expect(page.getByLabel(/6-digit code/)).toBeVisible()
  const tab = await context.newPage()
  await tab.goto('/login')
  await expect(tab.getByLabel('Enter the 6-digit code we sent to cuber@example.com')).toBeVisible()
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Log out' }).click()
  await page.getByRole('checkbox', { name: 'Keep data on this device' }).check()
  await page.getByRole('dialog').getByRole('button', { name: 'Log out' }).click()
  await expect(page.getByText('Sync your data between your devices')).toBeVisible()
  // Also not in another tab.
  await expect(tab.getByLabel('Email')).toHaveValue('')
  await expect(tab.getByRole('main')).not.toContainText('cuber@example.com')
  await page.goto('/login')
  await page.waitForTimeout(500)
  await expect(page.getByLabel('Email')).toHaveValue('')
  expect(await stored(page)).toContain('abbey')
})

test('a logout in another tab also clears the known address after "Change email", and closes the question', { tag: '@phone' }, async ({ page, context }) => {
  await keepData(page, context, {})
  await expire(page)
  const [tab, asked] = [await context.newPage(), await context.newPage()]
  await tab.goto('/login')
  // Known only a moment after the page opens. Without it nothing is sent.
  await expect(tab.getByLabel('Email')).toHaveValue('cuber@example.com')
  await tab.getByRole('button', { name: 'Send me an email' }).click()
  await tab.getByRole('button', { name: 'Change email' }).click()
  await expect(tab.getByLabel('Email')).toHaveValue('cuber@example.com')
  await asked.goto('/login')
  await askFor(asked, 'ben@example.com')
  await expect(question(asked)).toBeVisible()
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Log out' }).click()
  await page.getByRole('checkbox', { name: 'Keep data on this device' }).check()
  await page.getByRole('dialog').getByRole('button', { name: 'Log out' }).click()
  await expect(tab.getByLabel('Email')).toHaveValue('')
  await expect(question(asked)).toHaveCount(0)
  await expect(asked.getByLabel('Email')).toHaveValue('ben@example.com')
})

test('after an expired login, another address is asked too', { tag: '@phone' }, async ({ page, context }) => {
  const service = await keepData(page, context, {})
  await logIn(page)
  await expect(page).toHaveURL('/')
  await page.evaluate(() => localStorage.removeItem('blind-learner:auth'))
  await addWord(page, 'AC', 'acid')
  await page.goto('/login')
  await askFor(page, 'ben@example.com')
  await expect(question(page)).toContainText('1 change is in no account and will be lost.')
  await question(page).getByRole('button', { name: 'Cancel' }).click()
  await logIn(page)
  await expect(page).toHaveURL('/')
  await expect.poll(() => service.records.has('pair/AC')).toBe(true)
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

const DAY = 86_400_000
const device = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('blind-learner:device') ?? '{}') as Record<string, unknown>)
const changeDevice = (page: Page, changes: Record<string, unknown>) =>
  page.evaluate((changes) => {
    const settings = JSON.parse(localStorage.getItem('blind-learner:device')!)
    localStorage.setItem('blind-learner:device', JSON.stringify({ ...settings, ...changes }))
  }, changes)

/** A pair saved 31 days ago, as far as the reminder knows. */
async function oldData(page: Page) {
  await page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device')) {
      localStorage.setItem('blind-learner:device', '{"language":"en","setupDone":true}')
    }
  })
  await page.goto('/pairs/AB')
  await page.getByLabel('Word', { exact: true }).fill('abbey')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('link', { name: /^AB ?: ?abbey$/ })).toBeVisible()
  await expect.poll(async () => (await device(page)).dataSince).toBeGreaterThan(Date.now() - DAY)
  await changeDevice(page, { dataSince: Date.now() - 31 * DAY })
}

test('without an account, Home reminds to back up after 30 days', async ({ page }) => {
  await oldData(page)
  await page.goto('/')
  const card = page.getByRole('region', { name: 'Back up your data' })
  await expect(card).toContainText('Your data is only on this device.')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await expect(card.getByRole('link', { name: 'Log in to sync' })).toHaveAttribute('href', '/login')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    card.getByRole('button', { name: 'Download backup' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^blind-learner-\d{4}-\d\d-\d\d\.json$/)
  await expect(card).toHaveCount(0)
  expect((await device(page)).lastExportAt).toBeGreaterThan(Date.now() - DAY)
  await page.reload()
  await expect(page.getByRole('heading', { name: /^Good (morning|afternoon|evening)$/, level: 1 })).toBeVisible()
  await expect(card).toHaveCount(0)

  // The export was long ago: closing waits another 30 days.
  await changeDevice(page, { lastExportAt: Date.now() - 40 * DAY })
  await page.reload()
  await card.getByRole('button', { name: 'Remind me in 30 days' }).click()
  await expect(card).toHaveCount(0)
  expect((await device(page)).backupDismissedAt).toBeGreaterThan(Date.now() - DAY)
  await page.reload()
  await expect(page.getByRole('heading', { name: /^Good (morning|afternoon|evening)$/, level: 1 })).toBeVisible()
  await expect(card).toHaveCount(0)
})

test('the export in Settings also restarts the reminder, a CSV does not count', { tag: '@phone' }, async ({ page }) => {
  await oldData(page)
  await page.goto('/pairs/import')
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download my pairs as CSV' }).click()])
  expect((await device(page)).lastExportAt).toBeUndefined()
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Back up your data' })).toBeVisible()
  await page.goto('/settings')
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()])
  expect((await device(page)).lastExportAt).toBeGreaterThan(Date.now() - DAY)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /^Good (morning|afternoon|evening)$/, level: 1 })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Back up your data' })).toHaveCount(0)
})

test('the first real data asks for persistent storage, once per device', { tag: '@phone' }, async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('blind-learner:device')) {
      localStorage.setItem('blind-learner:device', '{"language":"en","setupDone":true}')
    }
    const count = (name: string) => localStorage.setItem(name, String(Number(localStorage.getItem(name) ?? 0) + 1))
    Object.defineProperty(navigator, 'storage', {
      value: {
        persisted: async () => false,
        persist: async () => {
          count('test:persist')
          return false
        },
      },
    })
  })
  const persistCalls = () => page.evaluate(() => Number(localStorage.getItem('test:persist') ?? 0))
  // Settings are not real data.
  await page.goto('/settings')
  await page.getByRole('switch', { name: 'Show sticker positions' }).click()
  await page.waitForTimeout(500)
  expect(await persistCalls()).toBe(0)
  expect((await device(page)).dataSince).toBeUndefined()

  const fill = async (pair: string, word: string) => {
    await page.goto(`/pairs/${pair}`)
    await page.getByLabel('Word', { exact: true }).fill(word)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
  }
  await fill('AB', 'abbey')
  await expect.poll(persistCalls).toBe(1)
  expect((await device(page)).persistAsked).toBe(true)
  const { dataSince } = await device(page)
  expect(dataSince).toBeGreaterThan(Date.now() - DAY)
  await page.reload()
  await fill('AC', 'acid')
  await page.waitForTimeout(500)
  expect(await persistCalls()).toBe(1)
  expect((await device(page)).dataSince).toBe(dataSince)
})

test('no reminder once the data is gone', { tag: '@phone' }, async ({ page }) => {
  await oldData(page)
  await page.goto('/')
  const card = page.getByRole('region', { name: 'Back up your data' })
  await expect(card).toBeVisible()
  await page.goto('/pairs/AB')
  await page.getByRole('button', { name: 'Clear pair' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Clear pair' }).click()
  await expect.poll(async () => (await device(page)).dataSince).toBeNull()
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /^Good (morning|afternoon|evening)$/, level: 1 })).toBeVisible()
  await expect(card).toHaveCount(0)
})

test('the grades are not explained while reviews of another device may still arrive', { tag: '@phone' }, async ({ page, context }) => {
  const service = fakeService()
  const add = (kind: string, id: string, data: unknown) =>
    service.records.set(`${kind}/${id}`, { kind, id, data, deleted: false, updatedAt: 1, rev: ++service.rev })
  add('setting', 'letters', 'ABCDEFGHIJKLMNOPQRSTUVWZ')
  add('pair', 'AB', { word: 'abbey' })
  add('pair', 'AC', { word: 'acid' })
  await service.connect(context)
  await page.goto('/login')
  await logIn(page)
  await expect(page.getByRole('link', { name: 'Start review' })).toBeVisible()

  const line = page.getByText('How well did you know it?')
  const showAnswer = async () => {
    await expect(page.getByRole('button', { name: 'Show word' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: /^Good/ })).toBeVisible()
  }
  let release!: () => void
  let gate = new Promise<void>((resolve) => (release = resolve))
  await context.route(/\/rest\/v1\/records/, async (route) => {
    await gate
    await route.fallback()
  })
  await page.goto('/review')
  await showAnswer()
  await expect(line).toHaveCount(0)
  release()
  // Decided when the answer was shown, so nothing appears later.
  await page.waitForTimeout(1000)
  await expect(line).toHaveCount(0)

  // Nothing came: this really is the first card. Known only after the first sync since the app was opened.
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Synced', exact: true }).filter({ visible: true })).toBeVisible()
  await page.getByRole('link', { name: 'Start review' }).click()
  // The review looks for stored reviews once more when it opens, faster than anybody can answer. Nothing shows when it is through.
  await page.waitForTimeout(500)
  await showAnswer()
  await expect(line).toBeVisible()

  // Another device has reviewed the other card since.
  add('reviewLog', 'pair/AC/5/x', { card: 'pair/AC', answer: 'acid', grade: 4, at: 5 })
  gate = new Promise<void>((resolve) => (release = resolve))
  await page.goto('/review')
  await showAnswer()
  await expect(line).toHaveCount(0)
  release()
  await page.goto('/')
  await expect(page.getByText('1 card learned')).toBeVisible()
  await page.getByRole('link', { name: 'Start review' }).click()
  await showAnswer()
  await expect(line).toHaveCount(0)
})
