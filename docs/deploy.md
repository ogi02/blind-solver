# Deployment

GitHub Actions (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, build and browser tests. Only if all pass does it upload the tested build to Cloudflare Pages.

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

The Supabase secrets are not used yet; #4 adds the database.

## Rolling back

1. **Right away:** Cloudflare dashboard › Workers & Pages › `blind-learner` › Deployments, open the menu of the last good production deployment and choose **Rollback**.
2. **Then in the code:** open the faulty pull request on GitHub, choose **Revert**, and merge the new pull request once it is green. Without this, the next merge brings the problem back.

People who have the app open get the usual "New version available" message, also for a rollback. A rollback does not undo database changes.
