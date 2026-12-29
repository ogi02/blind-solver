# Deployment

GitHub Actions (`.github/workflows/ci.yml`) runs lint, typecheck and unit tests, builds the app once, and runs the browser tests against that build in 4 parallel parts. Only if all pass does it upload the tested build to Cloudflare Pages. If a part fails, its report is kept with the run for 7 days as `playwright-report-<part>`.

| Trigger | Address |
|---|---|
| Merge to `main` | https://blind-learner.pages.dev |
| Pull request | `https://pr-<number>.blind-learner.pages.dev`, linked in a comment on the pull request |

After each deploy, `scripts/smoke.sh` checks that the live site serves that exact build, that deep links load, and that the cache headers are right. This runs after publishing: if it fails on `main`, the new version is already live, so open the site and roll back if it is broken. On a pull request, a failed deploy blocks the merge. Pull requests from forks and Dependabot are checked but not deployed, because they get no secrets.

## One-time setup (done)

1. **Cloudflare:** a free account with a Direct Upload Pages project named `blind-learner`, production branch `main`.
2. **API token:** https://dash.cloudflare.com/profile/api-tokens, a custom token with only **Account · Cloudflare Pages · Edit**. It may be shown as "Pages Write".
3. **Supabase:** two projects, `blind-learner` and `blind-learner-preview`, and an access token limited to them with **Project settings** and **Auth config** (read and write), **API keys** and **API key secrets** (read only).
4. **GitHub:** these repository secrets, under Settings › Secrets and variables › Actions. Never commit their values.

| Secret | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | the token from step 2 |
| `CLOUDFLARE_ACCOUNT_ID` | the code after `dash.cloudflare.com/` in the dashboard address |
| `SUPABASE_ACCESS_TOKEN` | the token from step 3 |
| `SUPABASE_PROD_REF`, `SUPABASE_PREVIEW_REF` | project IDs |
| `SUPABASE_PROD_DB_PASSWORD`, `SUPABASE_PREVIEW_DB_PASSWORD` | database passwords |

Re-running the workflow for an older commit on `main` does not deploy it; use a rollback for that.

If a token expires, create a new one the same way and replace its secret. Nothing else changes.

## Database and login

Pull requests use the `blind-learner-preview` project, `main` uses `blind-learner`. `scripts/supabase.mjs` does three things in CI:

- **env** puts the project's public address and key into the build. Both are visible in the app by design; the access rules in the database protect the data.
- **deploy** applies new files from `supabase/migrations` and sets the login options (code length, email text, allowed addresses). It runs before the app is published. Change login settings in the script, not in the dashboard, or the next deploy changes them back.
- **check** (preview only) logs in as two temporary users and checks saving, reading and the access rules.

The address and key are not in the repository. Where CI does not set them (local development, unit tests, and pull requests from forks and Dependabot), `vite.config.ts` uses placeholders: the app works, but logging in does not, and the browser tests answer the login calls themselves. To log in locally, put the public `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` of the preview project in `.env.local`, which git ignores. Never put a secret key there.

A migration that was already applied somewhere never runs again, so add a new file instead of editing it. Old app versions stay open in tabs, so a migration must keep working with the previous version. If two open pull requests both add migrations, the preview database accepts only one of them at a time.

### Login emails

Supabase's built-in email service has limits on the free plan: it sends only to members of the Supabase organization, only a few emails per hour, and its text cannot be changed. That text has a login link but **no code**. The link works only in the browser that asked for it, so it cannot log in the app installed on an iPhone home screen.

To get codes, and to let other people log in, add an SMTP service in both projects under Authentication › Emails › SMTP Settings. The next deploy then sets the email text with the code (`{{ .Token }}`), a 6-digit code valid for one hour, by itself.

### Invite-only accounts

The deploy turns off "Allow new users to sign up", and the app asks for a code with `shouldCreateUser: false`, so an unknown address gets "accounts are invite-only for now" instead of an email. To let someone in, add them in the project under Authentication › Users › **Add user › Create new user**, with **Auto confirm user** on. Do not use "Send invitation": its email has only a link that the app does not handle.

## Rolling back

1. **Right away:** Cloudflare dashboard › Workers & Pages › `blind-learner` › Deployments, open the menu of the last good production deployment and choose **Rollback**.
2. **Then in the code:** open the faulty pull request on GitHub, choose **Revert**, and merge the new pull request once it is green. Without this, the next merge brings the problem back.

People who have the app open get the usual "New version available" message, also for a rollback. A rollback does not undo database changes.
