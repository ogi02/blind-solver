# Product decisions

Decisions agreed before development. The critique agent reads this file and does not re-ask these.

| Topic | Decision |
|---|---|
| Platform | Mobile-first web app, installable PWA, works on phone and desktop. |
| Hosting | Cloudflare Pages (static, auto-deploy from GitHub, preview deploy per PR). |
| Data | Offline-first IndexedDB (Dexie) + Supabase (auth + Postgres) for sync between devices. |
| Lettering | Speffz (Latin A–X). |
| Default buffers | OP edges UR, OP corners ULB, M2 DF, Orozco corners UFR, 3-style edges UF / corners UFR, x-centers Ubl, +-centers Ub, r2 wings DFr. |
| Commutators | Built-in generator + import (CSV/paste) + per-case override. |
| Letter-pair proposals | Built-in English word list (offline, no AI/API). |
| Letter pairs | English words only. |
| UI languages | English and Bulgarian, switchable in settings. |
| Flashcards | Spaced repetition (FSRS) plus a free drill mode. |
| Visuals | None: text only (notation and letters). No 2D/3D cube rendering. |
| Scrambler | 3BLD, 4BLD, 5BLD, MBLD (N cubes), 3x3 corners-only, 3x3 edges-only. |
| Timer | Not included. |
| Process | Every feature is a GitHub issue, critiqued before development; all critique questions answered once, upfront. |

## Tech stack
React + TypeScript + Vite, vite-plugin-pwa, Tailwind CSS, react-i18next, Dexie, supabase-js, ts-fsrs, cubing.js (scrambles), own TS cube model, Vitest, Playwright, GitHub Actions.
