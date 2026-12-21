# Blind Learner

A mobile-first web app (PWA) for learning and practicing blindfolded Rubik's cube solving.

- Methods: Old Pochmann (edges + corners), M2 edges, Orozco corners, 3-style edges + corners, 4BLD/5BLD x-centers, +-centers and r2 wings
- Tutorials for every method
- Letter-pair trainer: saved, editable pairs, spaced-repetition flashcards
- Alg trainer
- BLD scrambler: 3BLD, 4BLD, 5BLD, MBLD, corners-only, edges-only
- UI in English and Bulgarian

See [docs/decisions.md](docs/decisions.md) for product decisions and the GitHub issues for the feature specs.

## Development

Needs the Node version in `.nvmrc`. Add or update packages with the npm version CI uses, for example `npx npm@10.9.2 install <package>`: newer versions can write a lockfile that `npm ci` rejects on Linux.

```sh
npm ci
npm run dev
```

| Command | What it does |
|---|---|
| `npm run lint` | oxlint, warnings fail |
| `npm run typecheck` | TypeScript |
| `npm test` | unit tests (Vitest) |
| `npm run build` | production build in `dist` |
| `npm run e2e` | Playwright against the build; run `npm run build` first, and `npx playwright install chromium` once |
| `npm run icons` | regenerate the app icons in `public` |

Interface texts live in `src/i18n`, in English and Bulgarian; see the [glossary](docs/glossary.md).

CI runs all of these on every pull request; `main` only accepts pull requests with a green `ci` check. Every merge to `main` deploys to https://blind-learner.pages.dev, and every pull request gets a preview. See [docs/deploy.md](docs/deploy.md).

## License

[MIT](LICENSE). The app ships packages under other licenses, all of which allow this, such as cubing.js under the MPL-2.0; the build adds their texts to `licenses.txt`, linked from the About page. Why cubing.js's 3x3 and 4x4 solvers by Chen Shuang are used under MIT is in [scripts/cs0x7f-license.txt](scripts/cs0x7f-license.txt) and [docs/decisions.md](docs/decisions.md).
