// Used by CI. Usage: node scripts/supabase.mjs env|deploy|check
//   env     adds the public address and key of the project to the build environment
//   deploy  applies new migrations and the login settings
//   check   (preview only) logs in as two test users and checks saving, reading and access rules
// CI logs are public: never print keys, passwords or response bodies.
import { spawnSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

const { SUPABASE_ACCESS_TOKEN, SUPABASE_REF, SUPABASE_DB_PASSWORD, SUPABASE_TARGET } = process.env
const isProduction = SUPABASE_TARGET === 'production'
if (!SUPABASE_REF || !SUPABASE_ACCESS_TOKEN) throw new Error('SUPABASE_REF and SUPABASE_ACCESS_TOKEN are needed')
if (!isProduction && SUPABASE_TARGET !== 'preview') throw new Error('SUPABASE_TARGET must be production or preview')
const project = `https://${SUPABASE_REF}.supabase.co`

async function call(what, url, { method = 'GET', headers = {}, body } = {}) {
  const response = await fetch(url, {
    method,
    headers: { ...headers, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  const text = await response.text()
  let data = null
  try {
    data = JSON.parse(text)
  } catch {
    // Not every answer has a body.
  }
  return { what, status: response.status, ok: response.ok, data }
}
function must(result) {
  // Only the management API's own explanation; other bodies could hold keys or tokens.
  const reason = result.isManagement && typeof result.data?.message === 'string' ? `: ${result.data.message}` : ''
  if (!result.ok) throw new Error(`${result.what} failed with status ${result.status}${reason}`)
  return result.data
}
const manage = async (what, path, options = {}) => {
  const url = `https://api.supabase.com/v1/projects/${SUPABASE_REF}${path}`
  const headers = { Authorization: `Bearer ${SUPABASE_ACCESS_TOKEN}` }
  return must({ ...(await call(what, url, { ...options, headers })), isManagement: true })
}

async function publicKey() {
  const keys = await manage('Reading the public key', '/api-keys')
  const key = keys.find((k) => k.type === 'publishable') ?? keys.find((k) => k.name === 'anon')
  if (!key?.api_key) throw new Error('The project has no public key')
  return key.api_key
}

async function env() {
  const key = await publicKey()
  // It ends up in a public bundle, so make sure that it is not one of the secret ones.
  const role = key.startsWith('eyJ') && JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role
  if (!key.startsWith('sb_publishable_') && role !== 'anon') throw new Error('This is not a public key')
  appendFileSync(process.env.GITHUB_ENV, `VITE_SUPABASE_URL=${project}\nVITE_SUPABASE_KEY=${key}\n`)
  console.log(`The build will use the ${SUPABASE_TARGET} project`)
}

const EMAIL = `<div style="font-family: sans-serif; max-width: 420px">
<h2>Blind Learner</h2>
<p>Your login code · Твоят код за вход:</p>
<p style="font-family: monospace; font-size: 32px; font-weight: bold; letter-spacing: 6px">{{ .Token }}</p>
<p>Or open <a href="{{ .ConfirmationURL }}">this link</a> in the browser where you asked for the code.<br>
Или отвори <a href="{{ .ConfirmationURL }}">този линк</a> в браузъра, в който поиска кода.</p>
<p style="color: #566173; font-size: 13px">It works for one hour. If you did not ask for it, ignore this email.<br>
Важи един час. Ако не си го поискал(а), не обръщай внимание на този имейл.</p>
</div>`
const SUBJECT = '{{ .Token }} · Blind Learner'

const AUTH = {
  site_url: isProduction ? 'https://blind-learner.pages.dev' : 'http://localhost:5173',
  uri_allow_list: isProduction
    ? 'https://blind-learner.pages.dev/**'
    : 'https://*.blind-learner.pages.dev/**,http://localhost:*/**',
  mailer_otp_length: 6,
  mailer_otp_exp: 3600,
  // Invite-only: people are added in the dashboard (docs/deploy.md), and the app never creates accounts.
  disable_signup: true,
}
const EMAILS = {
  // The first login of an address sends the confirmation email, later ones the magic link email.
  mailer_subjects_confirmation: SUBJECT,
  mailer_templates_confirmation_content: EMAIL,
  mailer_subjects_magic_link: SUBJECT,
  mailer_templates_magic_link_content: EMAIL,
}

async function deploy() {
  if (!SUPABASE_DB_PASSWORD) throw new Error('SUPABASE_DB_PASSWORD is needed')
  const password = encodeURIComponent(SUPABASE_DB_PASSWORD)
  if (password !== SUPABASE_DB_PASSWORD) console.log(`::add-mask::${password}`)
  // The pooler, because GitHub's machines cannot reach the database itself (IPv6 only).
  const host = `aws-1-${isProduction ? 'eu-west-1' : 'eu-west-2'}.pooler.supabase.com`
  const url = `postgresql://postgres.${SUPABASE_REF}:${password}@${host}:5432/postgres`
  const { status } = spawnSync('npx', ['--yes', 'supabase@3.7.0', 'db', 'push', '--yes', '--db-url', url], {
    stdio: 'inherit',
    // Without the access token, which this does not need.
    env: { ...process.env, SUPABASE_ACCESS_TOKEN: '', SUPABASE_DB_PASSWORD: '' },
  })
  if (status !== 0) throw new Error('Applying the migrations failed')

  await configure('login settings', AUTH)
  const { smtp_host: ownEmailService } = await manage('Reading the email service', '/config/auth')
  if (ownEmailService) await configure('login emails', EMAILS)
  else console.log('::notice::Login emails keep the standard text, with a link and no code: the free plan needs an own email service (docs/deploy.md)')
}

async function configure(what, wanted) {
  const current = await manage(`Reading the ${what}`, '/config/auth')
  const changed = Object.keys(wanted).filter((name) => current[name] !== wanted[name])
  if (changed.length) {
    const saved = await manage(`Changing the ${what}`, '/config/auth', {
      method: 'PATCH',
      body: Object.fromEntries(changed.map((name) => [name, wanted[name]])),
    })
    const ignored = changed.filter((name) => saved[name] !== wanted[name])
    if (ignored.length) throw new Error(`These ${what} were not accepted: ${ignored.join(', ')}`)
  }
  console.log(`${what}: ${changed.length ? `changed ${changed.join(', ')}` : 'up to date'}`)
}

async function check() {
  if (isProduction) throw new Error('The check creates users, so it never runs on production')
  const key = await publicKey()
  const keys = await manage('Reading the admin key', '/api-keys?reveal=true')
  const admin = (keys.find((k) => k.type === 'secret') ?? keys.find((k) => k.name === 'service_role'))?.api_key
  if (!admin) throw new Error('The project has no admin key')
  console.log(`::add-mask::${admin}`)
  const adminHeaders = { apikey: admin, Authorization: `Bearer ${admin}` }
  const expect = (what, passed) => {
    if (!passed) throw new Error(`Check failed: ${what}`)
    console.log(`ok  ${what}`)
  }

  const users = []
  try {
    for (let i = 0; i < 2; i++) {
      const email = `ci-${randomUUID()}@example.com`
      const user = must(
        await call('Creating a test user', `${project}/auth/v1/admin/users`, {
          method: 'POST',
          headers: adminHeaders,
          body: { email, email_confirm: true },
        }),
      )
      users.push({ id: user.id })
      const link = must(
        await call('Creating a code', `${project}/auth/v1/admin/generate_link`, {
          method: 'POST',
          headers: adminHeaders,
          body: { type: 'magiclink', email },
        }),
      )
      const token = link.email_otp ?? link.properties?.email_otp
      expect('codes have 6 digits', /^\d{6}$/.test(token))
      const session = must(
        await call('Logging in with the code', `${project}/auth/v1/verify`, {
          method: 'POST',
          headers: { apikey: key },
          body: { type: 'email', email, token },
        }),
      )
      users[i].headers = { apikey: key, Authorization: `Bearer ${session.access_token}` }
    }
    const [owner, stranger] = users
    const rest = `${project}/rest/v1`
    const push = (headers) =>
      call('Saving', `${rest}/rpc/push_records`, {
        method: 'POST',
        headers,
        body: { changes: [{ kind: 'setting', id: 'letters', data: 'x', deleted: false, updatedAt: Date.now() }] },
      })
    const read = (headers) => call('Reading', `${rest}/records?select=kind,id,data,updatedAt:updated_at,rev&rev=gt.0&order=rev`, { headers })

    must(await push(owner.headers))
    const [record, ...others] = must(await read(owner.headers))
    expect('a user reads back what they saved', record?.data === 'x' && record.rev === 1 && !others.length)
    expect('other users see nothing of it', must(await read(stranger.headers)).length === 0)
    const anonymous = { apikey: key }
    expect('without a login, reading is refused', [401, 403].includes((await read(anonymous)).status))
    expect('without a login, saving is refused', [401, 403].includes((await push(anonymous)).status))
    const direct = await call('Writing directly', `${rest}/records`, {
      method: 'POST',
      headers: stranger.headers,
      body: { user_id: owner.id, kind: 'setting', id: 'other', data: 1, updated_at: 1, rev: 9 },
    })
    expect('writing to the table directly is refused', direct.status === 403)
  } finally {
    for (const { id } of users) {
      const { ok } = await call('Deleting', `${project}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: adminHeaders })
      if (!ok) console.log('::warning::A test user could not be deleted from the preview project')
    }
  }
}

const command = { env, deploy, check }[process.argv[2]]
if (!command) throw new Error('Usage: node scripts/supabase.mjs env|deploy|check')
await command()
