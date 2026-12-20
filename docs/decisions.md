# Product decisions

Everything agreed with the product owner. The critique agent reads this file and does not re-ask these. Where an issue body conflicts with this file, this file wins.

## Product
| Topic | Decision |
|---|---|
| Name | **Blind Learner** (same in en and bg). Repo stays `blind-solver`. |
| Platform | Mobile-first web app, installable PWA, works on phone and desktop. |
| Design | A **Design concepts** issue comes first: mockups as artifacts (palette, typography, icon, key screens, navigation, letter-pair layout) reviewed and approved by the owner **before any UI development**. "No visuals" means no cube rendering, not no visual design. |
| Hosting / CI | Cloudflare Pages, deployed **from GitHub Actions only after lint/typecheck/test/build pass**; PR previews via the same pipeline; `main` protected. Own issue. |
| PWA updates | "New version available — Reload" toast, never a forced reload. |
| UI languages | English and Bulgarian. In Bulgarian, cubing jargon stays in **English** (buffer, parity, setup, commutator, wing…). Claude drafts bg text, owner reviews in PR previews. Notation and letters are never translated. |
| Visuals | No cube rendering; text only (notation and letters). |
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
| Piece type | Methods | Buffer (fixed?) |
|---|---|---|
| 3x3 edges / midges | OP (T-perm, helper UL), M2 (helper UB), 3-style | OP UR fixed · M2 DF fixed · 3-style UF default, any sticker |
| 3x3 corners | OP (modified Y-perm, swap RDF), Orozco (interchange slot UBR), 3-style | OP ULB fixed · Orozco UFR fixed · 3-style UFR default, any sticker |
| x-centers | **U2** (main), commutators (advanced, selectable) | U2: Ubl (A) fixed, helper Ufr (C), specials Urb (B)/Ulf (D) · comms: Ubl default, any |
| +-centers | **U2** (main), commutators (advanced, selectable) | U2: **Ul (D)** fixed, helper **Ur (B)**, specials Ub (A)/Uf (C) · comms: Ul default, any |
| Wings | r2 only (wing comms mentioned in tips) | DFr (U) fixed, helper **UBr (A)**, r-slice specials UFr (I)/DBr (S) |

- **Active vs learning:** one *active* method per piece type (used by memo checking); a multi-select *learning* list filters Learn and Trainers.
- **Flips/twists in place:** always memoed as **two targets**; tutorials also teach dedicated flip/twist algs.
- **M2 / r2 / U2 letter adjustments** (2nd target of a pair): shown as raw letters with a toggle for adjusted letters (highlighted). Trainers treat "2nd target" variants as separate cases.
- **Overrides:** every method's every case can be overridden by the user (validated before saving), with revert. Commutator methods also get generator + import + export.
- **Big-cube execution order:** default +-centers → x-centers → wings → midges → corners, configurable.
- **Orientation:** scrambles have **no random orientation moves**. Reference orientation white top, green front (configurable).

## Parity
| Method | Basic (default) | Advanced (taught too) |
|---|---|---|
| OP edges + OP corners | edges then corners, final alg swapping UB↔UL edges and UBR↔UFR corners | memo swap |
| M2 edges + OP corners (owner's method) | parity alg | **Owner's way:** trace corners first; if odd, trace edges as if UB and UL were swapped (A↔D, Q↔E); execute edges, then corners; the last Y-perm fixes it |
| 3-style | trace edges with UF/UR swapped; last corner with corner + UF/UR swap alg | — |
| Orozco | last target with parity alg per edge method | — |
| r2 wings | one extra r2, then a 2-wing swap alg (same alg on 4x4 and 5x5, from a known source) | memo swap |
| U2 centers | add a target to make the count even (interchangeable centers) | — |
| 4x4 corner parity with OP | separate fix alg (owner uses this) | absorb into wing memo; **both accepted by the checker** |

Every tutorial has **basic + advanced** variants where they exist, and a **Tips & tricks** section (e.g. J-perms for OP edges, I/S comms in M2, memo swapping, flip/twist algs, wing comms). Algs, setups and comms are checked against well-known community sources **and** verified by tests on the cube model.

## Memo: "Check my memo" (not a single solution)
- The user types their memo; the app checks that executing it would solve the cube, accepting any valid cycle breaks, center choices and parity swaps, and points to the first wrong letter and missed flips/twists/parity.
- An **example memo** (one valid memo, deterministic: Speffz-order cycle breaks, method-aware) is available behind a tap.
- Available for 3BLD, corners-only, edges-only, 4BLD, 5BLD. **Not for MBLD.**

## Letter pairs
- One word + optional note per pair. Same word on two pairs allowed with a warning.
- Changing the word resets its flashcard; editing the note keeps it. An empty word cannot be saved; "Clear pair" (confirmed) removes word + card, keeps review logs.
- Import preview: new / changed / invalid, "overwrite changed" toggle on by default. CSV export.
- All 576 pairs listed; progress counts 552 (doubles excluded). Layout decided in Design concepts.
- Proposals: built-in ~15k imageable English words + **CMUdict** pronunciation; vowel second letter = first vowel sound; generated adjective+noun phrases ranked below words; used words ranked lower and tagged; no "hide forever" in v1. Downloaded on first use, cached offline, licenses credited.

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
- Overriding an alg resets that card (history kept); each buffer is its own deck.
- Cases shown as letters; setting to add sticker positions.

## 3-style generator
- `[setup: [A, B]]`, setup ≤ 3 moves; rank by move count then ergonomics (R U D M preferred, B/L penalized); cross-checked against community lists, established comms win; deterministic.
- v1 covers different-piece 3-cycles; a hand-checked set of flip/twist and parity algs ships for default buffers.
- Import: Speffz letters, user letters, or sticker names; strict validation, transposed-sheet detection; preview with "replace all" / "only non-overridden"; CSV export.

## Scrambler
- 3BLD, 4BLD, 5BLD, MBLD (N cubes), corners-only, edges-only; no orientation moves.
- Corners-only / edges-only never have parity.
- MBLD: list of N scrambles only, copy all.
- Big-cube scrambles ship before big-cube memo checking.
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
