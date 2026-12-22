# Product decisions

Everything agreed with the product owner. The critique agent reads this file and does not re-ask these. Where an issue body conflicts with this file, this file wins.

## Product
| Topic | Decision |
|---|---|
| Name | **Blind Learner** (same in en and bg). Repo `blind-solver`, **public** (for free branch protection). Production URL `blind-learner.pages.dev`, no custom domain yet. |
| License | **MIT** (`LICENSE`), decided 2026-12-21 in #44; before that the app had no license. cubing.js stays, including its 4x4 scrambler, used under MIT: see the #44 row below. Every package in the build must allow MIT. |
| Platform | Mobile-first web app, installable PWA, works on phone and desktop. |
| Design | A **Design concepts** issue comes first: mockups as artifacts (palette, typography, icon, key screens, navigation, letter-pair layout) reviewed and approved by the owner **before any UI development**. "No visuals" means no cube rendering, not no visual design. |
| Hosting / CI | Cloudflare Pages (Direct Upload project), deployed **from GitHub Actions only after lint/typecheck/test/e2e/build pass**; PR previews via the same pipeline; `main` protected (PR + green CI, 0 approvals). **Two Supabase projects:** production + preview (previews/dev only). **Migrations run automatically in CI** (preview on PRs, production before deploy). |
| PWA updates | "New version available — Reload" toast, never a forced reload. |
| UI languages | English and Bulgarian. In Bulgarian, cubing jargon stays in **English** (buffer, parity, setup, commutator, wing…). Claude drafts bg text, owner reviews in PR previews. Notation and letters are never translated. |
| Visuals | No cube rendering; text only (notation and letters). |
| Design deliverable | **One interactive prototype artifact** using real Tailwind tokens (CSS variables), light/dark + en/bg toggles, **every page mocked** (incl. login, first-run setup, dialogs, toast, sync badge). Letter-pair overview: **two layouts mocked**, owner picks. Approved tokens go straight into the theme; screenshots committed to `docs/design/`. |
| Fonts | Self-hosted variable sans (Latin + Cyrillic, subset, precached); monospace for notation, memo and letters. |
| Visual direction | **Night Focus**: dark-first, light theme too. Inter + JetBrains Mono. Accent **Glacier** `#99F6E4` (dark text on it; links/badges on light theme `#115E59`; lines, progress bars, switch tracks and outlines on light theme `#14B8A6`). Grades: Again coral `#F2836B`, Hard orange `#F6A35B`, Good yellow `#F5DC5A`, Easy green `#5FD39A`. Full tokens in `docs/design.md` once approved. |
| Letter input | **Custom on-screen letter pad** on phones (display letters, space, backspace); physical keyboard on desktop. |
| Timer | Not included. |

## Lettering & notation
| Topic | Decision |
|---|---|
| Scheme | Speffz positions internally. **Display letters are configurable**; owner's scheme = Speffz with **X → Z** everywhere (corners, edges, wings, centers). Imports declare whether they use Speffz or the user's letters. |
| Wing lettering | **Scheme 1:** each face's letter goes to the wing that is *second clockwise* on that edge (face in Speffz net orientation). A=UBr, B=URf, C=UFl, D=ULb · E=LUf, F=LFd, G=LDb, H=LBu · I=FUr, J=FRd, K=FDl, L=FLu · M=RUb, N=RBd, O=RDf, P=RFu · Q=BUl, R=BLd, S=BDr, T=BRu · U=DFr, V=DRb, W=DBl, X=DLf. |
| `r` notation | BLD style: `r l u d f b` = single inner slice on 4x4/5x5, `Rw` = wide, `2R`/`3R` accepted. Display in r style with a setting for 2R style. Scrambles in WCA notation. |
| 3-cycle direction | Memo "AB" = buffer piece → A, A's piece → B, B's piece → buffer. |
| Notation page | Built by #9 (3x3 + comm brackets); big-cube notation added by the center/wing issues. |

## Methods
| Piece type | Methods | Buffer (all fixed) |
|---|---|---|
| 3x3 edges / midges | OP (T-perm, helper UL), M2 (helper UB), 3-style | OP UR · M2 DF · 3-style UF (C) |
| 3x3 corners | OP (modified Y-perm, swaps buffer E with V, on DFR), Orozco (interchange slot UBR), 3-style | OP UBL, sticker E (L face) · Orozco UFR · 3-style UFR (C) |
| x-centers | **U2** (commutators: backlog, #50) | U2: Ubl (A), helper Ufr (C), specials Urb (B)/Ulf (D) |
| +-centers | **U2** (commutators: backlog, #50) | U2: **Ul (D)**, helper **Ur (B)**, specials Ub (A)/Uf (C) |
| Wings | r2 only (wing comms mentioned in tips) | DFr (U), helper **UBr (A)**, r-slice specials UFr (I)/DBr (S) |

- **Fixed buffers (#48):** no screen, setting, import option or URL lets the user choose a buffer; each lesson states its buffer. 3-style uses UF and UFR because they are the most used 3-style buffers and the ones most comm sheets are written for. OP, M2, Orozco, r2 and U2 only work with their own buffer. Center commutators are in the backlog (#50).
- **Active vs learning:** one *active* method per piece type (used by memo checking); a multi-select *learning* list filters Learn and Trainers.
- **Flips/twists in place:** always memoed as **two targets**; tutorials also teach dedicated flip/twist algs.
- **M2 / r2 / U2 letter adjustments** (2nd target of a pair): shown as raw letters with a toggle for adjusted letters (highlighted). Trainers treat "2nd target" variants as separate cases.
- **Overrides:** every method's every case can be overridden by the user (validated before saving), with revert. Commutator methods also get generator + import + export.
- **Big-cube execution order:** default +-centers → x-centers → wings → midges → corners, configurable.
- **Orientation:** scrambles have **no random orientation moves**. Reference orientation white top, green front (configurable).
- **U2 centers:** setups generated by search as *clean* setups (move only the target into the helper spot, leave the rest of the U layer alone), specials (x: B/D, +: A/C) get dedicated algs; for x-centers (#15) and +-centers (#16) they are found by search and verified on the cube model, as no community U2 list could be read (see the #15 and #16 rows); the owner overrides where different.

## Parity
| Method | Basic (default) | Advanced (taught too) |
|---|---|---|
| OP edges + OP corners | edges then corners, final alg swapping UB↔UL edges and UBR↔UFR corners | memo swap |
| M2 edges + OP corners (owner's method) | parity alg | **Owner's way:** trace corners first; if odd, trace edges as if UB and UL were swapped (A↔D, Q↔E); execute edges, then corners; the last Y-perm fixes it |
| 3-style | trace edges with UF/UR swapped; last corner with corner + UF/UR swap alg | — |
| Orozco | last target with parity alg per edge method | — |
| r2 wings | owner's alg `r' U2 r U2 r' U2 x r U2 r U2 r U2 r2 U2 x' r' U2` (pure alg, no extra r2 before it). Checked on 4x4 and 5x5 against cubing.js: it swaps wings UFr and DBr and undoes the half-turned r-slice centers that an odd number of r2 targets leaves. Corners and midges stay solved. After an odd number of targets (the r slice half turned, DFr and UBr swapped) it solves both, and moves only white U-face centers among themselves, so they stay solved by colour (#17) | none for now |
| U2 centers | add a target to make the count even (interchangeable centers); default closing target = helper (bare U2) | — |
| 4x4 corner parity with OP | separate fix alg (owner uses this) | absorb into wing memo; both taught |

Every tutorial has **basic + advanced** variants where they exist, and a **Tips & tricks** section (e.g. J-perms for OP edges, I/S comms in M2, memo swapping, flip/twist algs, wing comms). Algs, setups and comms are checked against well-known community sources **and** verified by tests on the cube model.

## Memo checking / tracing: **backlog**
Memo checking, tracing and example memos (#8, #18) are moved to the backlog (not scheduled). The scrambler shows scrambles only. Tutorials use fixed, hand-checked worked examples. Answers already given for them are kept in those issues for if they come back.

## Letter pairs
- One word + optional note per pair. Same word on two pairs allowed with a warning.
- Changing the word resets its flashcard; editing the note keeps it. An empty word cannot be saved; "Clear pair" (confirmed) removes word + card, keeps review logs.
- Import preview: new / changed / invalid, "overwrite changed" toggle on by default. CSV export.
- All 576 pairs listed; progress counts 552 (doubles excluded). Layout: **sections** (one section per first letter, 6-column grid, A–Z jump bar, search, "Only empty" toggle); the 24×24 matrix was rejected.
- Scrambler event picker: all six types visible at once (3×2 grid), no horizontal scrolling.

## Flashcards (FSRS)
- Separate cards per direction; word→pair off by default.
- Day starts 04:00 local; new-card limit (default 20) per account.
- New cards in fill order (setting: alphabetical / random).
- Weak = last grade Again or Hard.
- "Again" cards return in the same session (1 min, 10 min); desired retention 0.90.

## Alg trainer
- One set per method × piece type (letters for OP/M2/Orozco/r2/U2 incl. 2nd-target variants, pairs for comm methods) + a Specials set (parity, flips, twists).
- 3x3: solver-generated setup scramble that doesn't reveal the alg; 4x4/5x5: inverse shown after reveal.
- 4 grades, success = not Again; drill mode updates stats only.
- Weak = last grade Again or Hard. Filters: first letter, second letter, saved custom lists.
- Overriding an alg resets that card (history kept); one deck per set, case ids `method:piece:case`.
- Cases shown as letters; setting to add sticker positions.

## 3-style generator
- `[setup: [A, B]]`, setup ≤ 3 moves; rank by move count and ergonomics together (R U D M preferred, B/L penalized; weights in the #12 log); cross-checked against community lists, established comms win; deterministic.
- v1 covers different-piece 3-cycles; a hand-checked set of flip/twist and parity algs ships for the buffer. Only the UF and UFR sets are bundled; there is no generation for other buffers.
- Import: Speffz letters, user letters, or sticker names; no buffer field; strict validation (a sheet for another buffer is rejected, and the message says it may be for a different buffer), transposed-sheet detection; preview with "replace all" / "only non-overridden"; CSV export.

## Scrambler
- 3BLD, 4BLD, 5BLD, MBLD (N cubes), corners-only, edges-only; no orientation moves.
- Corners-only / edges-only never have parity.
- MBLD: list of N scrambles only, copy all.
- No memo checking or trace (backlog). Screen stays awake while a scramble is shown (setting, on by default). No progress marker / text-size control.
- Current set + last 20 scrambles kept on device (not synced).

## Data & sync
- Offline-first IndexedDB (Dexie) + Supabase (Postgres + auth), last-write-wins per record with natural-key ids.
- Login: 6-digit email code (link as fallback). No OAuth in v1.
- Second device: automatic merge. Logout asks "Keep data on this device?" (default No). Local data is tied to its owner account; a different account wipes it first.
- Settings sync except UI language and theme (per device).
- Review conflicts: append-only review logs, card state rebuilt by replay.
- Export everything as one JSON backup; restore offers merge (default) or replace.

## Tech stack
React + TypeScript + Vite, vite-plugin-pwa, Tailwind CSS, react-i18next, Dexie, supabase-js, ts-fsrs, cubing.js (scrambles, 3x3 solver), own TS cube model, Vitest, Playwright, GitHub Actions.

## Working agreement for development
- The owner does **not** review PRs or alg tables. A code-reviewer agent reviews every PR; findings are fixed, then the PR is merged once CI passes.
- `main` is protected: PR required, the `ci` check must pass, no human approval required, no force pushes.
- Alg tables are verified by community sources + cube-model tests. The owner overrides individual algs in the app if they differ.
- Questions that come up during development: pick the most sensible option, record it here with the reason, keep going, and list it in the final report.
- Milestones M1–M5 run without stopping; a short summary after each.
- App icon (#61): the owner's illustration (made with Google Gemini, Nano Banana; Google claims no ownership; not under MIT) for the large icons, the "masked grid" mark for favicon, sidebar and monochrome. Approved by the owner.

## Decided during development
Made without the owner, as agreed above. Listed in the final report.

| Issue | Decision | Reason |
|---|---|---|
| #1 | The app registers its own service worker instead of using the vite-plugin-pwa helper | The helper reloaded other open tabs, and missed later updates after one was dismissed |
| #1 | Installed apps check for a new version when resumed, at most once an hour | Resuming is not a page load, so the browser would not check |
| #21 | Preview addresses are `pr-<number>.blind-learner.pages.dev`, not the branch name | Short and predictable, and not affected by how branch names are shortened |
| #21 | Database migrations and the Supabase build settings join the pipeline in #4 | There is no database schema to test them with before that |
| #3 | On 3x3, `r` means the wide move `Rw`; on 4x4 and 5x5 it stays the single inner slice | A 3x3 has no separate inner slice next to R, and 3x3 alg sheets use it that way |
| #3 | `3r` and `2r` are rejected with a clear message; `3R` and `3Rw` work | Sources disagree on whether it is one slice or a wide move, so guessing could teach a wrong alg |
| #3 | The full wing letter table is checked by tests instead of by the owner | The owner no longer reviews tables, and the table itself was agreed earlier |
| #2 | The first-run setup is built with the app shell, without the login step, which joins in #4 | It needs only letters and methods, which are settings |
| #2 | Setup offers the two ready letter schemes; single letters are changed in Settings | A 24-letter form is too much for a first start |
| #2 | Typing a letter that is already used swaps the two positions | The scheme stays valid at every moment, so there is no error state |
| #2 | New users start with standard Speffz and OP; the setup asks right away | OP is where beginners start |
| #2 | Choosing a method during setup makes it the only one being learned; changing it later in Settings keeps the earlier ones | Trying out options in the setup should not fill the learning list |
| #4 | One `records` table for all kinds of data (settings, pairs, algs, review logs) instead of one table each | One access rule and one sync path to get right; new features need no migration |
| #4 | The account numbers every accepted change per user, instead of using a server time as the sync position | Two changes can share a time, and a slow one can appear late; a number cannot be skipped |
| #4 | Login comes first on a new device, and settings from the account skip the setup | Otherwise the setup's choices would replace the ones in the account |
| #4 | The link in the email works only in the browser that asked for the code | Otherwise someone could send you a link that logs you in to their account and collects your data |
| #4 | Logging out without keeping data also shows the first start again | The next person on a shared device starts clean |
| #4 | Restoring by replacing also deletes on the user's other devices | It should make the account exactly like the backup |
| #4 | The login page accepts a code and a link, whichever the email has | Supabase's free plan sends only a link until an own email service is set up; then the code appears without a new app version |
| #30 | After sending, the login page explains the link; the code field is behind "I have a code" | The emails have only a link for now, and a code field shown first made the owner ask for a second email |
| #4 | Replacing everything from a backup needs a connection when logged in | Otherwise records this device has not seen yet would come back |
| #5 | A word belongs to the letters shown, not to the stickers | "cat" fits C and T. After changing the scheme, words of a letter that is no longer used are kept but hidden, and come back with the letter |
| #5 | The jump bar has 44px buttons and scrolls sideways | The 30px ones of the prototype are hard to hit |
| #5 | An imported row without a note keeps the existing note | Losing them would be a surprise |
| #5, #7 | Each flashcard review stores the word; a card uses only the reviews of its current word | Two devices then agree without comparing clocks. Going back to an earlier word also brings back its progress |
| #5 | Files that are not UTF-8 are read as Windows-1251, or Windows-1252 when that gives mixed words | That is what Excel saves on Bulgarian and Western Windows |
| #6, #31 | The word suggestions were removed; a pair has only its word and note | The owner found them not useful enough to justify their code and data |
| #7 | A card is "learned" once it has passed its first steps, and "retention" is the share of learned cards remembered in the last 30 days | Two of the definitions that the critique offered, and the ones Anki users expect |
| #7 | A new word → pair card waits until the day after its pair → word card | Both on one day would give the answer away |
| #7 | Clearing a pair and giving it the same word again continues its flashcard | The reviews are still true |
| #7 | "As you filled them in" goes by when a pair was last saved | Good enough for cards that are not learned yet, and needs nothing extra |
| #7 | Schedules have no random spread ("fuzz") | Two devices must come to the same dates |
| #9 | An own alg for OP can be a setup for the swap alg, or a whole alg. The app finds out which | A J-perm for UF is not a setup, and typing the T-perm into every alg would be tedious |
| #9 | Own algs are checked again every time they are read, and ones that do not work are ignored | A backup or another version of the app can hold anything |
| #9 | Tests check every alg in the lessons, and that every worked solve ends with a solved cube | A wrong letter in an example would confuse a beginner most |
| #9 | The setup table rests on the cube model, plus partial matches with community lists | A full comparison was not possible: the forum that has the list blocks automated reading |
| #9 | A chapter counts as read when the user goes on with "Next", and a lesson opens where they stopped | Jumping around in the list of chapters should not complete a lesson |
| #9 | The progress in lessons is synced and part of the backup | People read on the computer and on the phone |
| #9 | The Notation page has only 3x3 moves and brackets; big cubes join with their methods | Nothing in the app uses them before that |
| #9 | The lessons are part of the main app file, not loaded separately | They are small, and a separate file could be missing after an update in another tab |
| #9 | The parity alg for OP comes between edges and corners, not at the end as the issue says | After an odd number of edges UBR and UFR are swapped, so the corner memo would put them in the wrong places |
| #14 | Scrambles are kept in a database of their own on the device, which logging out, syncing and backups do not touch | They are not part of the account, and the existing database needs no new version |
| #14 | Every event shows its latest scramble again until "New scramble"; the 20 sets before these, of all events together, are on a page of their own | A phone can close the app in the middle of an attempt |
| #14 | The next scramble is made ahead, and 4x4 has its own worker | "New scramble" is instant, and nothing waits for the tables of the first 4x4 scramble |
| #14 | Changing the number of MBLD cubes adds or removes cubes at the end; cancelling goes back to the set before | The cubes that are already scrambled stay right |
| #14 | 5x5 scrambles are 60 random moves that the app picks itself, not with cubing.js | There is no random-state solver for 5x5, and WCA uses random moves too. cubing.js would add 210 KB to the download for it |
| #14 | The parts of cubing.js that the app does not use are left out of the offline copy | They would add 1 MB. What is left is 46 KB compressed |
| #10 | The M2 algs were compared with Stefan Pochmann's own M2 page (web archive) and Shotaro Makisumi's M2 guide (cubefreak mirror) | All 16 setups outside the M slice do the same as Pochmann's algs, and so do the ones for UF and DB. He turns the cube (`x'`) where the app uses `B`. Move for move, 13 of the 17 setups with BU are Makisumi's; LF, DL, DR and RF are Pochmann's shorter ones. For FU, BD and BU, Pochmann uses the alg of the other side and flips the edges later, so there was nothing to compare. The alg for BU is Makisumi's |
| #10 | For FU and BD, two algs from other sites are in the tips as alternatives; the app's own were not found in a list that could be read | All were checked on the cube model. The app's alg for BD was seen only in a search result from the speedsolving forum, which blocks automated reading |
| #10 | An own alg for M2 must leave the M slice half turned, like the algs of the app | One that leaves it straight would break the next target of the pair |
| #10 | With "Show adjusted letters", examples get a second line with the changed letters marked, and the table of algs says which alg to use in the second place | The memo stays the raw one that the lesson teaches |
| #10 | Parity with Orozco or 3-style corners: M2's parity alg, the last corner target as a pair with UBR, then OP's parity alg | Nothing new to learn for someone who knows OP, and it works for every corner method with the buffer UFR |
| #10 | Own algs are tried as a whole alg first and as a setup second, also for OP | Typed for the helper itself, the swap alg would also pass as its own setup, and be done three times |
| #11 | Orozco is taught as one insert per target into UBR, the interchange `U'`, the insert undone, and `U`; the second target of a pair is the same backwards | The "Orozco tutorial" on Google Docs (the community guide) does the same: buffer → target → helper for the first target, its inverse for the second. Its algs were all checked on the cube model. For LDB, FDL and RDB its algs are the app's own; for LDF, FDR, RDF and BDL it inserts to the buffer (`[U, R' D R]`), which is in the tips; for BDR the app's insert is shorter |
| #11 | Every D-face target is a D move and the insert of DBR, `R2 D R2 D' R2`, not the tutorial's 8-move commutators with a cube rotation | One rule for all of them; the tutorial's algs are in the tips |
| #11 | The six U-layer targets and the two other sides of UBR are special: whole algs from the tutorial (A-perms without a rotation, COLLs, twists), and the lesson also teaches an L move plus the commutator of the D-layer place | As the issue says; the two steps need nothing new |
| #11 | UBR itself (B) is a target with nothing to do, so there are 21 | Breaking a cycle there costs nothing |
| #11 | Parity: with OP edges the corners come first and no parity alg is needed; with M2 edges the M2 parity alg, the corners and then OP's parity alg (as the M2 lesson says), or the edge memo swap A↔D, Q↔E and only OP's alg; with 3-style edges a UF/UR memo swap and the J-perm | An odd number of T-perms swaps UFR and UBR back. The tutorial's own alg for M2 edges, `D R2' D' r2 U R D R' D' R U' R' U R' U'`, is not taught: the merged lessons already use two algs that the user knows |
| #11 | An example can name its edge method, and its steps are shown and tested in the order in which it is solved; parity rows show their alg | With Orozco the order and the parity algs depend on the edge method |
| #11 | An own alg for Orozco is an insert or a whole alg for the first target; the second target is always its inverse | Then one alg per target is enough, as in the tutorial |
| #44 | cubing.js's 3x3 and 4x4 solvers, by Chen Shuang (the 4x4 one via csTimer), are used under MIT | In [min2phase#17](https://github.com/cs0x7f/min2phase/issues/17) cubing.js asked for another license for "the 4x4x4 reduction solver from cstimer" and more; the author added MIT options for min2phase, TPR-4x4x4-Solver and sq12phase ([commit](https://github.com/cs0x7f/TPR-4x4x4-Solver/commit/e432528210ddcc4fb75586a14163b172795caa9f)), and cubing.js moved the code to `vendor/mit` ([commit](https://github.com/cubing/cubing.js/commit/b4e71392)). Not stated: the answer names the TPR repository, not csTimer's file, and the csTimer folder in cubing.js still holds csTimer's GPLv3 license file. Recorded in `scripts/cs0x7f-license.txt`, which goes into `licenses.txt` |
| #44 | `licenses.txt` is made during the build from the packages in its output, not from `npm ls` | `npm ls` also listed packages that are not shipped, such as `@img/sharp-wasm32`. Packages that are not imported as modules (fonts, Tailwind, the service worker, code copied into cubing.js) are listed by hand |
| #40 | The letter pad shows only on touch screens without a mouse (`pointer: coarse`); there the cells use `inputmode="none"`, so the phone's keyboard stays closed, and a connected keyboard still types | The same rule as for phones in the decisions, without guessing from the screen width |
| #40 | The pad stays open after a letter is tapped, and closes with Done; it sticks to the bottom of the screen, above the navigation, so the grid stays visible above it | Changing a letter often takes a second try, such as after a swap |
| #40 | A message comes only after a swap, after a change that hides filled-in words, and after Reset all; it stays at the top of the screen until it is closed or undone, with Undo | A plain change needs no message; a message that disappears could be missed before Undo |
| #40 | Hidden words are counted with doubles such as AA | They are filled-in words too, and are hidden the same way |
| #40 | A changed letter has a coloured border and its Speffz letter small in the corner, and a list below the grid names every changed letter with its own Reset | Not by colour alone, and resetting one letter needs a button that screen readers can reach |
| #40 | Settings and the setup summary say "Speffz" or "Speffz, N letters changed", in place of the preset names | The presets are gone; the count tells the owner's X → Z apart from Speffz |
| #40 | In the first setup, "Change letters" opens and closes the grid; it is open from the start if the letters already differ from Speffz, such as after going back a step | The grid is the same one as in Settings, so the choice is never hidden |
| #12 | The search uses the outer layers and M, E, S, no wide moves or rotations. A commutator is an insert of up to three moves and an interchange of one, either way round, with a setup of up to three moves; every pair was found within three | Wide moves and longer inserts made the search much slower and were not needed for any pair. The interchange may not be on the axis of the first or last move of the insert, so that no commutator is written with moves that merge inside it |
| #12 | Ranking by cost: moves after cancelling (STM, M counts one), plus half a point per point of penalty (R U D M 0, F E S 1, L B 2, plus 1 for F2, L2 or B2), plus 1 if the last setup move is on the axis of the commutator's first move; then fewer moves, the shorter setup, the text | With move count first, about 260 of the 378 corner commutators had L or B; now 142 do. Two L or B moves cost as much as two more R, U, D or M moves, so an alg with easy moves wins if it is at most one or two moves longer. Where only L/B algs are that short, such as DU–DX (UFL with the D layer), they stay. A setup that merges into the commutator hides its parts. Regrips are not modelled. The text as the last step keeps the result the same on every run |
| #12 | Not cross-checked against community comm sheets | No sheet for UF/UFR could be read automatically. Every alg is verified on the cube model, and the owner can replace any of them with an own alg |
| #12 | A pair backwards is generated once and written as the inverse: `[S: [A, B]]` becomes `[S: [B, A]]` | The issue asks for alg(BA) = inverse(alg(AB)), and the lessons teach it |
| #12 | Two targets on one piece (a flip or a twist with the buffer) are pairs of the set too: 22 for edges, 42 for corners, each `[S: [X, U]]` where X turns only the buffer within the U layer (edges `F E F2 E2 F`, found by search; corners the twist from the OP lesson). Pairs that do the same share one alg | That is what such a pair does when it comes up in a memo, so a solve can use every pair as one alg |
| #12 | Parity: the last edge target goes with UR and the last corner target with UBR, and the J-perm comes at the end | The same as tracing the edges with UF and UR swapped, without changing the memo. With OP corners the edges are traced with UB and UL swapped; with OP edges the corners come first, as in Orozco |
| #12 | The algs are precomputed by `scripts/three-style.ts` (about a minute) into two JSON files in `src/methods`, which the app loads only when a 3-style Algs tab or pair is opened (own file, precached for offline). The tests verify every alg and run the corner twist search again | The app has nothing to compute, and the main file stays as small as before; the edge search is too slow to repeat in CI |
| #12 | The Algs tab of a pair set shows one first letter at a time, chosen with chips and kept in the address, or the pairs that start with what is typed, in the user's letters | 462 or 420 rows are too many for one list on a phone |
| #12 | Import and CSV export of comm sheets come in a second PR | The generator, the sets, the Algs tab and the lessons are a coherent first step, and own algs per pair already work |
| #12 | A sheet is a grid when its first row of more than one cell (title rows of one cell above it are skipped) is at least two targets after the first cell; otherwise one pair per line, with the alg after a comma, semicolon, tab or colon, or after the first space. Tabs (pasted from a spreadsheet) win over `;` and `,`; separators inside brackets do not split, so `AB, [R, U]` needs no quotes; tabs always split, and a line with an unclosed bracket is split again without brackets, so a broken cell is listed and the others still count | That is how sheets are pasted from Google Sheets or Excel, and how lists are typed. Cells such as `-` or `x` on the diagonal are skipped |
| #12 | Single letters are read as the user's letters or Speffz (chosen as in the pair import, own letters first); targets of two or three face letters are always sticker names, `UBL` and `BUL` being two stickers of one corner. A list pair of sticker names is `UB UR`, `UB-UR` or `UBUR` | A name can never be a single letter, so no third choice is needed |
| #12 | Every cell is checked with the same check as an own alg. A target on the buffer piece is listed once per row or column; an alg that cycles three pieces without the buffer is "for another buffer"; either makes the preview say the sheet may be for another buffer | One wrong header would otherwise give 20 errors; the hint is what the owner asked for (#48) |
| #12 | Transposed: when more cells are right with first and second target swapped than as written, the preview says so and offers a toggle that reads the whole sheet swapped. A new sheet, a file or an emptied field turns it off | Every alg of a transposed sheet is the inverse of the right one, so this is clear-cut, and a one-tap fix is enough |
| #12 | "Replace all" is the default and replaces own algs too; "Keep mine" imports only pairs without an own alg. Pairs that are not in the sheet stay as they are. A cell that is the app's alg removes an own alg instead of storing a copy | As in the pair import, where overwriting is on by default; a sheet with gaps must not wipe algs |
| #12 | Imported algs store `source`: `{ from: 'file', name }` or `{ from: 'paste' }`, next to `text`; the pair's page says "Imported from …". An alg typed in later has no source | Only added fields, so older clients and the trainer read the records as before |
| #12 | The export is a grid in the user's letters, rows the first target, with the buffer's name (`UF`, `UFR`) in the corner and the user's own algs where there are any; it imports again unchanged. Import and export are two buttons above the pair list | A grid is what comm sheets look like; the user's letters are what they read in the app |
| #47 | Own OP corner algs that no longer do what the set needs are deleted at every start, not only once with a flag | The A/P algs can never pass for E/V, so an alg saved after the update is never touched; and old ones that come back later, from a backup or the account, go too |
| #47 | The lesson's setup examples are {C} `F2 D`, {T} `R`, {H} `D' R` and {V}; the save-moves tip is {W} then {H}, whose `D` and `D'` cancel out completely | One example of each length, as before; the critique named {W} and {H} |
| #47 | Lessons write a buffer as the piece in writing order and the sticker's letter, such as "UBL, sticker E" and "UF, sticker C" (bg "стикер"); Settings no longer lists buffers (#48) | The same form for all buffers; UBL, not ULB, because the lessons and the rest of the app write it so |
| #47 | Orozco: "In OP you started from {E}. Now you start from {C}, and {E} is a target like the others" | Both letters name the old buffer sticker |
| #48 | Buffers are fixed: 3-style UF (C) and UFR (C); Settings → Buffers, its route and the synced `buffers` setting are removed, and a `buffers` value from an older client or backup is ignored | The defaults were the most used buffers; a choice no one changes is a screen and a setting to keep right. Center commutators, the only other comm method, moved to the backlog (#50) and are no longer a method in the app |
| #15 | U2 setups are the shortest clean ones the search finds (`scripts/u2-centers.ts`, r u R l b f d F D, no U, cleanness checked on 4x4 and 5x5 at once); among equally short ones the one with easier moves (r u R, then F D d f, then l b), then the text | 12 targets need three moves (slice out, `u`/`d`, slice back), F K P Q four, the D face five or six. The tests check every setup on both cubes and run the search again up to four moves |
| #15 | B: `U2 [r: [f u f', U']]`, D: `U2 [f': [r' u' r, U]]`: a U2 and a pure x-center commutator, found by searching `[S: [A, B]]` with one setup move; the ones without l or b were taken | No community U2 list could be read automatically (as in #9/#12), so B and D are verified on the cube model only. Both are 11 moves; the owner can override them |
| #15 | Algs are checked exactly, sticker by sticker, not by colour; a set can name other cubes (`alsoSizes`) and own algs must work on all of them (U2: 4x4 and 5x5) | A check by colour cannot see an alg that swaps two white centers at A, B, C, D, which a scrambled cube would show. An alg using `3L` works on 4x4 but not 5x5 and is rejected |
| #15 | Tracing by colour: a piece goes to the first place of its colour, in letter order, that does not have that colour; a white piece in the buffer goes to B, C or D if one needs it, otherwise the first wrong place starts a new cycle; an odd count adds C. The examples are checked by this rule on 4x4 and 5x5 | One fixed rule makes the examples reproducible and is easy for a beginner; choosing better places is a tip |
| #15 | The x-center lesson's examples are 4x4 scrambles with only an x-center memo (`@solve scramble \| memo`); the tests check that they also trace the same and end solved on 5x5 | Same algs and same letters on both cubes |
| #15 | The case set's `parity` is `U2` (the closing target C, `closingTarget`), so the Algs tab and the trainer's Specials have it, labelled "Odd number of targets: add C", not "Parity" | On 4x4 "parity" reads as wing parity; C itself is also one of the 23 targets |
| #15 | The own-alg hint "the M slice has to be half turned" now names the layer of the swap ("the layer that U2 turns") | It is shared by M2 and U2 |
| #15 | The r2 wing parity alg (#17) leaves x-centers solved by colour after an odd number of r2s: tested in `u2.test.ts` on 4x4 and 5x5 | Asked for in the round-2 notes of #15 |
| #15 | A commutator tip shows two whole pairs ({BC}, {DC}); commutators as a method stay in #50 | The issue asks for comms in the tips; the generator is out of scope |
| #13 | A deck per case set, and a Specials deck where the set has a parity alg or flips/twists: parity for OP, M2 and 3-style, plus the 22 edge flips and 42 corner twists of 3-style, which leave the main 3-style decks. Orozco has no Specials deck (its parity depends on the edge method; its twists N and Q are ordinary targets) | The decks follow the data that exists; OP and M2 have no flip or twist algs as data yet |
| #13 | Letter decks have a "2nd target" card where the second target of a pair is another alg: M2's C, I, S and W, and every Orozco target (its alg backwards). The helper cases that do nothing (M2 A, Orozco B) are left out | "Trainers treat 2nd target variants as separate cases"; a card with nothing to do teaches nothing |
| #13 | Card ids are `alg/<method>:<piece>:<case>` (case `C2` for a 2nd target, `parity`); drill grades are stored as reviews of `drill/<card id>`, so FSRS never sees them | One review log for both modes, synced and backed up like the letter pairs' |
| #13 | A card's answer is the moves of the alg in use, compared with capitals; an own alg that does other moves starts the card over, one that is the same moves (such as a setup written out as a whole alg) does not. Times seen and success rate count every review, earlier algs too; weak (last grade Again or Hard, either mode) looks only at the alg in use | "Overriding resets the card, history kept" |
| #13 | The new-card limit is the existing "new cards per day" setting, applied to each deck; new cards seen outside the chosen filter count against it. New cards come in the order of the user's letters ("as you filled them in" has no meaning for algs and acts as alphabetical) or random | No extra setting; filters must not get around the limit |
| #13 | Filters (first letter, second letter for pair decks, weak only, a saved list) work in both modes. Lists belong to one deck, are typed as cases in the user's letters (`AB`, `C2`, `parity`) and are synced records of their own kind (`algList`); a drill can save its missed cases as a list | Typing is quicker than ticking hundreds of pairs, and works with a screen reader |
| #13 | The 3x3 setup scramble is the 3x3 solver's scramble (in the scramble worker) for the state before the alg. Algs that leave the M slice turned (M2) are solved with the slice straightened and the scramble ends in `M2`, so the cube is solved after the alg. It is shown before the alg; 4x4/5x5 sets would show the alg backwards after the reveal | The solver ignores centers; the scramble must still not give the alg away |
| #13 | The trainer lists the methods being learned, with an "All methods" switch like Learn; r2 and U2 appear once their case sets exist | Same as Learn; the deck code takes any case set |
| #16 | +-center U2 setups are the shortest clean ones the search finds (`scripts/u2-centers.ts tcenter`, the same search as #15, generalised): moves r u R F D d f M E l b S, no U; clean on the 5x5 only. Ease order r u R, then F D d f M E, then l b S | Every target needs three or four moves: 11 need three (`r`/`S` out, `E`/`u`/`d`, back), the rest four. The tests run the search again up to four moves, so every setup is the shortest there is |
| #16 | A: `U2 [r: [f E' f', U']]`, C: `[r: [U', f E' f']] U2` (A backwards). Found by searching `U2` plus `[S: [X Y X', U*]]` (and the commutator before the `U2`) with at most one setup move, as for #15; of the 11-move ones, these use no l, b or S, and C being A backwards is one alg to learn | **From search, not a community list:** no community U2 +-center list could be read automatically (as in #9/#12/#15), so A and C are verified on the cube model only. The owner can override them |
| #16 | +-centers are 5x5 only: the case set has size 5 and no `alsoSizes`, own algs are checked on the 5x5 (so `3R` is the middle slice), the trainer shows no 3x3 setup scramble, and the lesson says a 4x4 has none | The 4x4 has no +-centers (`letterTable(4, 'tcenter')` throws) |
| #16 | Tracing is the #15 rule for any U2 center type (`traceCenters`): buffer D, a white piece in the buffer goes to A, B or C if one needs it, an odd count adds B (`closingTarget`, "Odd number of targets: add B") | Same rule, same reasons as for x-centers |
| #16 | The lesson's examples are 5x5 scrambles with only a +-center memo (`@solve scramble \| memo`, the type from the lesson); the short ones use inner and middle slices, the whole solve a 40-move WCA-style 5x5 scramble. The tests check that each traces to its memo and ends with the +-centers solved and every other piece type untouched | Short scrambles make the tracing easy to follow; the whole solve is a real scramble |
| #16 | Parity interplay: tested that `r2` + the owner's r2 parity alg, and `M2` + the M2 parity alg (M = the 5x5's middle slice, `3R`; the alg has no wide moves), leave +-centers and x-centers solved by colour on the 5x5. The lesson explains it in a chapter of its own | Asked for in the round-2 notes. How 3x3 wide moves map to the 5x5 midges belongs to the midge issues; the M2 parity alg needs none |
| #16 | Commutator tip: {CB} `[r: [U', f E' f']]` (C's alg without its U2) and {AB} `[U2 r: [f E' f', U']]`; commutators as a method stay in #50 | As in #15 |
| #15 | `RouterProvider` comes from `react-router/dom`, not `react-router` | Only that one passes `flushSync` to React DOM. Without it, a radio button that writes the address (Train → Drill) commits a task later, after React has already undone the click, and the e2e test failed when the machine was busy |
| #17 | r2 setups are the shortest that the search finds (`scripts/r2-wings.ts`, `src/methods/r2Search.ts`): moves U R D L F B u l d f b, no r; a setup counts only if setup, `r2`, setup undone and `r2` is exactly the wing 3-cycle on 4x4 and 5x5 with every other sticker home, centers by piece (so setups never move DFr or the r-slice centers in net). Ease order U R D L, then F B u l d, then f b | Stricter than "centers by colour", and it holds for every target. 12 setups have three moves and are M2's; B D H N four; C Q W five. The tests run the search again up to four moves |
| #17 | K (DFl) is `l2` and the setup of Q: `l2 B U' L B' U` (six moves) | The search up to five moves finds nothing for K; a full six-move search takes far longer. Of the six-move ones built from a slice turn and another setup, this one has no f or b and the lowest penalty (owner review of #59) |
| #17 | I: `[U': [R' F' R, b']] r2`, S: `r2 [U': [b', R' F' R]]` (I backwards). The commutator is the r2 analogue of M2's I alg `[U': [R' F' R, S]] M2`, found by searching `[Z: [X, Y]]` (X up to three moves, Y one move, Z up to two) for the exact 3-cycle DFr→UFr→UBr on 4x4 and 5x5; among the 10-move ones it is the one closest to M2's | **From search, not a community list:** no community r2 list could be read automatically (Pochmann's r2 page is gone, the speedsolving wiki refuses automated reads), so setups, I and S are verified on the cube model only. The owner can override them |
| #17 | The trainer has 22 targets (no A, the helper), I and S as second targets, and the parity alg in Specials | As M2 (#13) |
| #17 | Lesson examples are wing-only 4x4 scrambles (`@solve scramble \| memo` with the lesson's type), built as the inverse of wing commutators per pair, and for odd memos the inverse of the last target and the parity alg (written without x rotations, `r' U2 r U2 r' U2 r F2 r F2 r F2 r2 F2 r' U2`, which is the same alg; the lesson's tip names it). The tests check they trace to the memo on 4x4 and 5x5 with every center solved, and end solved with the parity alg after an odd memo | Wings come after the centers, and the parity alg only keeps centers solved by colour if they were solved |
| #17 | Tracing rule (`traceWings`, tests only): the buffer piece names the next target; a cycle break goes to A if it is wrong, otherwise to the first wrong place in letter order | As the M2 lesson; makes the examples reproducible |
| #17 | Parity is taught as one alg right after the last target, no advanced variant | Round-2 decision |
| #17 | Tests asked for in the #16 review: every r2 pair on 4x4 and 5x5 leaves x-centers (and +-centers on 5x5) solved by colour (`r2.test.ts`); every M2 midge pair on the 5x5 leaves +-centers and x-centers solved by colour (`u2.test.ts`) | Both lessons say later steps leave the centers solved |
