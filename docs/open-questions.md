# Open questions (from the critique pass)

Every feature issue (#1–#18) was reviewed by the critique agent. This file lists every question whose answer changes what gets built. Each one has a **suggested default**.

**How to answer:** reply with something like "accept all defaults except C2: …, 5.6: …". You only need to write where you disagree. Answers get recorded in `docs/decisions.md`, and the issues get updated and labeled `ready`.

Spec fixes that need no decision (wrong facts, missing test criteria, missing dependencies) will be applied to the issues directly. The important ones are listed at the end.

---

## Cross-cutting (affect several issues)

**C1. Meaning of lowercase `r` (#3, #15, #16, #17).** SiGN and cubing.js read `r` as `Rw` (two layers). BLD convention reads `r` as the single inner slice (`2R`). Every r2 and center-comm alg depends on this.
*Default:* in algs, `r/l/u/d/f/b` = single inner slice on 4x4 and 5x5, `Rw` = wide, and `2R`/`3R` explicit slices are accepted too. Algs are displayed in `r` style, with a setting to show `2R` style instead. The scrambler outputs WCA notation (`Rw`, `3Rw`).

**C2. Speffz wing lettering (#3, #17, #18).** Sources disagree on which of the two wings at each edge gets which letter. This decides every wing letter pair. (The critique also confirmed that the r2 helper must be **UBr**, not UBl as the issue said, because `r2` swaps DFr with UBr. I'll fix that.)
*Default:* the most common convention. Each wing takes the midge letter of the face it is read from, and the wing to the right (seen from that face) gets the letter. I'll put the full 24-letter wing table in the #3 PR for you to check before anything builds on it.

**C3. Which settings sync across devices (#2, #4).**
*Default:* methods, buffers, execution order, FSRS settings and generator options sync. UI language and theme stay per device.

**C4. Configurable buffers (#2, #8, #9, #10, #11, #12, #15, #16).** OP, M2 and Orozco algorithms only work with their standard buffers.
*Resolved (#48):* every buffer is fixed: OP (UR, UBL sticker E), M2 (DF), Orozco (UFR), r2 (DFr), U2 (Ubl, Ul), 3-style UF and UFR. The user cannot choose a buffer; each lesson states its buffer. Center commutators are in the backlog (#50).

**C5. Which method is "active" vs. "learning" (#2, #13, #14, #18).** You may be learning two methods at once (e.g. OP → M2).
*Default:* one **active** method per piece type, used by the scrambler's memo reveal. Separately, a multi-select **learning** list filters the Learn and Trainers sections.

**C6. Parity conventions (#8, #9, #10, #11, #12).** These decide the letters the app shows in a memo.
*Default:*
- **OP:** trace corners on the original scramble. Execute edges then corners, then finish with one parity alg that swaps UB↔UL edges and UBR↔UFR corners.
- **M2 edges:** the edge memo is unchanged and a parity flag is shown. The parity alg depends on the corner method; I'll provide one for each pairing (OP / Orozco / 3-style corners).
- **3-style:** with parity, trace edges as if UF and UR are swapped. The last corner target uses a corner-swap + UF/UR-swap parity alg.
- **Orozco:** the last unpaired target is solved with a parity alg, one for each edge method.

**C7. Flipped edges / twisted corners in place (#8, #10, #11).**
*Default:* shown as two targets (a cycle break into the piece) for every method. For 3-style there's a setting to list twists and flips separately instead.

**C8. M2 and r2 letter display (#8, #10, #17).** The second target of each pair swaps C↔W and I↔S (r2: C↔W).
*Default:* show the raw traced letters, with a toggle to show adjusted letters and the swapped ones highlighted. The trainers treat C/W/I/S "as 2nd target" as their own cases.

**C9. Per-case alg overrides (#9, #10, #11, #12, #15, #16, #17).**
*Default:* commutator methods (3-style, x-centers, +-centers) get the generator, import, per-case override and revert. Fixed methods (OP, M2, Orozco, r2) get a curated, test-verified table with "common alternative" notes and no overrides in v1.

**C10. Solving orientation (#14, #18).** WCA BLD scrambles end with random wide moves.
*Default:* a "solving orientation" setting (white top, green front). For 3x3 and 5x5, the reveal first shows the rotation needed (e.g. `x y'`). On 4x4, tracing is relative to the corners and no rotation is shown.

**C11. Big-cube execution order (#16, #17, #18).**
*Default:* +-centers → x-centers → wings → midges → corners, changeable in settings. The tracer makes sure that running the solve in that order ends solved.

**C12. FSRS sync conflicts (#4, #7).** If the same card is reviewed offline on two devices, simple last-write-wins loses a review.
*Default:* review logs are append-only. On a conflict, the card state is rebuilt by replaying the merged logs in time order.

**C13. Bulgarian translations (#2, all tutorials).**
*Default:* I draft the Bulgarian text with every feature, and you review it in the PR preview. For cubing jargon (buffer, parity, commutator, setup, wing…) the Bulgarian sentence gives the English term in brackets on first use, then uses the English term after that. There is one shared glossary file. Notation and letters are never translated.

**C14. Shared notation page (#9–#17).** No issue owned it.
*Default:* #9 builds `/learn/notation` for 3x3, and #15–#17 add the big-cube notation.

---

## #1 Project scaffold
**1.1** Should production deploy only after CI passes? Cloudflare's own Git integration deploys even when CI is red. *Default:* deploy from GitHub Actions after lint, typecheck, test and build pass. PR previews use the same route. `main` is protected and requires CI.
**1.2** How does an installed PWA update? *Default:* show a "New version available, reload" toast, with no forced auto-reload.
**1.3** App name, icon and theme color? *Default:* "Blind Solver" in both languages, a simple monogram icon I make, and a neutral dark theme color.

## #2 App shell
**2.1** Six tabs don't fit a 360px bottom bar, especially with Bulgarian labels. *Default:* 5 tabs (Home, Learn, Letter pairs, Trainers, Scrambler), with Settings as a gear icon in the top bar.

## #4 Data layer & sync
**4.1** Logging in on a second device that already has local data. *Default:* merge silently using last-write-wins. Records use natural-key ids (pair "AB", case `method:piece:case`), so they never duplicate.
**4.2** What happens to local data on logout? *Default:* ask "Keep data on this device?", defaulting to No (wipe).
**4.3** Logging in with a different account on the same device. *Default:* the local data's owner is remembered. If the new account doesn't match, local data is wiped before pulling, and only never-owned local data is uploaded.
**4.4** Login method. A magic link opens Safari instead of an installed iOS PWA. *Default:* a 6-digit email code typed into the app, with the magic link in the same email as a fallback. No Google or GitHub login in v1.
**4.5** Should JSON backup import merge or replace? *Default:* both. Merge is the default; replace needs confirmation.

## #5 Letter pairs
**5.1** One word per pair, or several alternatives? *Default:* one word plus a free-text note.
**5.2** When a pair's word changes, should its flashcard reset? *Default:* yes, reset it to new. Editing only the note keeps the schedule.
**5.3** Deleting/clearing a pair. *Default:* a "Clear pair" action with confirmation. The card is soft-deleted and the review history is kept.
**5.4** Should an import overwrite pairs that already have a different word? *Default:* the preview has a "changed rows" toggle, on by default.
**5.5** Should the same word be allowed on two pairs? *Default:* allowed, with an "also used by XY" warning.
**5.6** Phone layout for 576 pairs. *Default:* one section per first letter, each a 4–6 column grid of second letters (filled cells show the word), with a sticky A–X jump bar and an "only empty" filter.
**5.7** Pairs that can never come up in a memo (AA, or two stickers of the same piece like A/E/R). *Default:* list them but keep them out of a separate "useful pairs" progress count.

## #6 Word proposals
**6.1** Should sound matching use pronunciation data (CMUdict) or a spelling heuristic? *Default:* a spelling heuristic (ck→K, ph→F, kn→N, …), which is smaller and good enough.
**6.2** Two-word phrases: generated (adjective + noun) or curated? *Default:* generated, and ranked below single words. This guarantees coverage of hard pairs (X, Q…).
**6.3** Pairs whose second letter is a vowel ("BA"). *Default:* match the first vowel after the first letter (bat, bag), then fall back.
**6.4** Should already-used words be ranked lower, marked, or both? *Default:* both: shown after unused words with a "used by XY" tag.
**6.5** "Hide this suggestion forever"? *Default:* not in v1.
**6.6** Word list size. *Default:* about 10–20k imageable words, ≤ 300 KB gzipped, cached for offline use. The source and license will be credited.

## #7 Flashcards
**7.1** Are pair→word and word→pair separate cards? *Default:* yes, each with its own schedule. Word→pair is off by default.
**7.2** When does the day roll over, and is the new-card limit per device or per account? *Default:* 04:00 local time, per account.
**7.3** Order of new cards. *Default:* the order you filled in the pairs, with alphabetical or random as settings.
**7.4** What counts as a "weak" card? *Default:* 2+ lapses, or last grade Again, or retrievability < 0.7.
**7.5** A pair's word is cleared. *Default:* the card is suspended (schedule kept) and resumes if a word is set again.
**7.6** Do cards graded "Again" come back in the same session? *Default:* yes, with short steps (1 min, 10 min). Desired retention is 0.90 (adjustable).

## #8 Memo tracing (3x3)
**8.1** Cycle-break order. *Default:* the next unsolved piece in Speffz order, skipping buffer and helper pieces. M2 breaks into non-M-slice pieces first.
**8.2** In "separate flips/twists" mode, what if the buffer itself is flipped or twisted? *Default:* anything involving the buffer is always shown as targets.

## #9 Old Pochmann
*(Covered by C4, C6, C9, C14. Practice UI lives in the alg trainer #13; #9 provides the data.)* No additional questions.

## #10 M2
*(Covered by C6, C7, C8, C9.)* No additional questions.

## #11 Orozco
**11.1** Formulation. *Default:* buffer UFR, a fixed U-layer interchange with slot UBR, and one insertion per target. Pair alg = first half(a) + second half(b), with the exact formula written into the issue. The trainer drills the 21 insertions.
**11.2** Targets that can't use a plain insertion (U-layer stickers next to the buffer or slot). *Default:* listed in the table with longer algs and flagged "special".

## #12 3-style
**12.1** Generator search space. *Default:* the form `[A: [B, C]]`, with setup ≤ 3 moves (widened to 4 if needed), using U D R L F B M S E and wide moves, no rotations. Rank by STM, then by an ergonomics table (R U D M preferred, B and L penalized). Results are deterministic.
**12.2** Scope beyond plain 3-cycles. *Default:* v1 generates only different-piece 3-cycles (440 edge and 378 corner cases for UF/UFR). It ships a small hand-checked set of flip/twist algs and one parity alg for the buffer (fixed, #48). Everything else comes through import or override.
**12.3** Import header formats. *Default:* Speffz letters or location names ("UBL"/"BUL"). Other lettering schemes are out of scope.
**12.4** Import validation. *Default:* an alg counts as valid only if it solves exactly that cell's case. If a sheet looks transposed, there's a one-tap "transpose sheet".
**12.5** An import hits existing overrides. *Default:* the preview shows how many would change, and you choose "replace all" or "only non-overridden".
**12.6** Export of your comm sheet. *Default:* yes, as CSV in grid layout.

## #13 Alg trainer
**13.1** Case sets. *Default:* one set per method and piece type: single letters for OP/M2/Orozco/r2, letter pairs for comm methods. A small "Specials" set per method holds parity, flips and twists.
**13.2** Showing a setup scramble gives away the answer if it's just the inverse. *Default:* on 3x3, a solver-generated setup that doesn't spell out the alg. On 4x4/5x5, the inverse is shown only after reveal.
**13.3** Grades. *Default:* the same 4 grades as flashcards, where success = anything but Again. Drill mode only updates stats.
**13.4** What "weak case" means. *Default:* < 80% success over the last 5 attempts (min 3), or 2+ lapses.
**13.5** Subsets. *Default:* by first letter, by second letter, and custom saved lists.
**13.6** What happens to a card when you override its alg? *Default:* it resets to new and keeps its stats. One deck per set (buffers are fixed, #48).
**13.7** Showing a case. The app has no visuals, so beginners may not know where a letter is. *Default:* letters only, with a setting to add positions, e.g. "A (UBL) → B (UBR)".

## #14 Scrambler
**14.1** Corners-only and edges-only scrambles never have parity. *Default:* no parity by default, with an "allow parity" toggle that leaves one swapped pair of the other piece type.
**14.2** Random orientation moves on corners-only/edges-only scrambles? *Default:* yes, same as 3BLD.
**14.3** How long is scramble history kept? (An MBLD attempt can be killed when the phone backgrounds the app.) *Default:* the current set and the last 20 scrambles are kept on the device, not synced.
**14.4** MBLD memo reveal. *Default:* each cube's memo is computed when you open it, and there's a "copy all" for the scrambles.
**14.5** 4BLD/5BLD before big-cube tracing (#18) is done. *Default:* the scrambles ship first, and reveal shows "coming soon".

## #15 x-centers
**15.1** Generator moves. *Default:* inner slices plus face turns, no rotations. Prefer 8-move pure comms with setups of ≤ 2 moves.
**15.2** Verification. *Default:* every comm must work on both 4x4 and 5x5 and disturb nothing else.
**15.3** Odd number of center targets. *Default:* the last comm adds an already-solved spot of the buffer's color, so there's never a lone target.
**15.4** Choosing between several valid same-color spots. *Default:* the first unsolved spot of that color in Speffz order (deterministic). Same-face pairs are generated but hidden in the case browser.

## #16 +-centers
**16.1** Verification. *Default:* strict: an exact 3-cycle with everything else untouched.
**16.2** Generator. *Default:* outer turns, inner slices and M/E/S, prefer ≤ 14 STM, no wide moves, and a guaranteed fallback so no pair is ever empty.

## #17 r2 wings
**17.1** Wing parity. *Default:* finish with one more `r2` to restore the centers, then one documented 2-wing swap alg per cube size.
**17.2** Is 3-style for wings out of scope? *Default:* yes, r2 is the only wing method for now.

## #18 Big-cube memo tracing
**18.1** Supported method combinations. *Default:* centers by comms, wings by r2, midges by any 3x3 edge method, corners by any 3x3 corner method.
**18.2** 4x4 corner parity with OP (Y-perms also swap the UB/UL wings). *Default:* fold it into the wing memo and report "corner parity: absorbed into wings".
**18.3** Since many center memos are valid, should the app check a typed-in memo? *Default:* no. Show the app's memo with a note that other center memos can also be valid.

---

## Main spec fixes (applied without a question)
- **#10:** the M2 special-case list was wrong (FD is a buffer sticker). The special targets are C, I, W, S, plus A and Q (helper).
- **#8/#10:** the M2 swap rule is "2nd target of each pair", not "odd positions".
- **#8:** parity is defined as corner-permutation parity, not "odd letter count".
- **#17:** the r2 helper is UBr, not UBl.
- **All method issues:** one 3-cycle direction convention (memo "AB" = buffer→A→B). Verification tests check the full pair alg: an exact cycle, everything else solved, centers included.
- **#1:** Lighthouse no longer has a PWA category. Installability and offline are tested with Playwright instead.
- **#4:** natural-key ids, a server-side sync cursor, schema versions, tombstone cleanup, and retry/backoff with a clear message when the Supabase project is paused.
- **#14:** cubing.js `randomScrambleForEvent` for 333bf/444bf/555bf/333mbf. Corners-only and edges-only use a random state solved by a 3x3 solver. The scramble worker is precached so it works offline.
- Missing dependencies, i18n criteria and empty states added throughout.
