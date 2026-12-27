# Product decisions

Everything agreed with the product owner, and the choices made during development. The critique agent reads this file and does not re-ask these. Where an issue body conflicts with this file, this file wins. Issue numbers say where a decision was made; git history keeps the reasons in full. Most points that cite an issue number were decided during development without the owner, as the working agreement allows; the old "Decided during development" table in git history (before #64) lists exactly which. New ones are marked "(agent)".

## Product
| Topic | Decision |
|---|---|
| Name | **Blind Learner** (same in en and bg). Repo `blind-solver`, **public** (for free branch protection). Production URL `blind-learner.pages.dev`, no custom domain yet. |
| License | **MIT** (`LICENSE`, #44). Every package in the build must allow MIT. See the License section below for cubing.js. |
| Platform | Mobile-first web app, installable PWA, works on phone and desktop. |
| Design | Approved in #20: UI follows `docs/design.md` and the prototype it links. |
| Hosting / CI | Cloudflare Pages (Direct Upload project), deployed **from GitHub Actions only after lint/typecheck/test/e2e/build pass**; PR previews via the same pipeline at `pr-<number>.blind-learner.pages.dev` (#21: short, predictable, not affected by branch-name shortening); `main` protected (PR + green CI, 0 approvals). **Two Supabase projects:** production + preview (previews/dev only). **Migrations run automatically in CI** (preview on PRs, production before deploy). |
| PWA updates | "New version available — Reload" toast, never a forced reload. The app registers its own service worker, not the vite-plugin-pwa helper (it reloaded other tabs and missed later updates after a dismissal). Installed apps check for a new version when resumed, at most once an hour (#1). |
| UI languages | English and Bulgarian. In Bulgarian, cubing jargon stays in **English** (buffer, parity, setup, commutator, wing…). Claude drafts bg text, owner reviews in PR previews. Notation and letters are never translated. |
| Visuals | Still cube pictures, drawn from the cube model for 3x3, 4x4 and 5x5: a 3D cube (from the front, or from behind and below) and a flat cube. No animation. White on top, green in front, whatever the orientation setting; the user's letters (#76). |
| Letter picture | On the Letters page and in the lessons on wings and centers: a large 3D cube with "Show the back", and the flat cube below it as a map. In the lessons it is in the `letters` chapter, on a 5x5 (agent). It starts with the piece at A (agent), on the Letters page at C, for UF and UFR, the examples in its text (agent, #78). A tap on any sticker of a coloured piece marks that piece, also on the side of a wing without a letter; the 3D cube then keeps showing the tapped side. A tap on a grey sticker or a gap picks the nearest letter on the 3D cube, and on the flat cube only turns the 3D cube (agent) (#76). |
| Flat letter picture | In the `letters` chapters of the 3x3 lessons (OP, M2, Orozco, 3-style): only the flat cube of the letter picture, with all letters of the edges or corners. A tap on a sticker marks the whole piece. The Letters page and the lessons on wings and centers stay as they are. It starts with the buffer of the method, which the text is about, and has the same text about the marked piece and the letters as text; a tap on a grey sticker or a gap picks the nearest letter, as on the 3D cube (#97, #98). |
| "Algorithm" | English texts in the app say "algorithm", never "alg": lessons, guides, buttons, tabs, messages and text alternatives. Code, routes, stored data and these docs keep the short form (#95). |
| Alg pictures | Still, made by doing the real alg on the cube model; the 3D cube with the flat cube below it, every time. They start unsolved and end solved; letters stay at their places, the outline goes with the piece from the buffer. A setup with a swap alg: four pictures on a 3x3 (two by two on a phone), one step at a time on big cubes. Algs written as one commutator: one step at a time, with arrows for the result, or marks for flips and twists. Everything else: before and after, below each other on a phone for big cubes (agent). In a lesson the first one of a chapter, and of every tip (agent), is open, the others are behind "Show on the cube"; also for parity, flip and twist algs that stand alone in a paragraph (agent). The page of an alg shows the alg in use. Not in the list of the Algorithms tab, the import preview or the trainer (#79). |
| Alg pictures, details | (agent, #79) An alg for M2, r2 or U2 that starts or ends with that move has it as a step of its own, and the arrows are where the commutator starts. For a target in the turned layer, such as M2's C, the arrow goes to where its place is after the half turn, and the text says so. A swap alg alone in a lesson is shown with the helper as the target. A commutator that does more than one 3-cycle, or two turned pieces, is shown before and after. |
| Memo pictures | One step at a time on the flat scrambled cube, open from the start (agent), below the examples of "Memorizing" and "Cycle breaks" in all nine lessons, for the pieces of the lesson. The card above has only the scramble, so that learners can trace on their own first: the picture builds the memo, and the full memo is there at the last step. No text above names it, and the memo of the other piece type is not shown (#97). Parity, special targets and whole solves have no picture and keep their memos in the card. Each step marks the sticker to look at, names its colours, points to where it belongs and adds the letter; the steps come from the cube model, and only where a new cycle starts is read from the memo (#80). |
| Memo pictures, details | (agent, #80) In colour are the centers and the piece to look at; for center memos all centers of that type, and grey where the memo has already been. When the buffer piece turns up, the arrow goes to the buffer and no letter is added. The start of a new cycle, also at a flipped or twisted piece, is a step without an arrow. A cycle that comes back to its start ends in that same step. For centers the text and the letters name the places of that colour that are done. x-center and wing memos are on a 4x4, like their scrambles. The steps build the raw memo; with "Show adjusted letters" the adjusted one is below it at the last step (#97). |
| Fonts | Self-hosted variable sans (Latin + Cyrillic, subset, precached); monospace for notation, memo and letters. |
| Visual direction | **Night Focus**: dark-first, light theme too. Inter + JetBrains Mono. Accent **Glacier** `#99F6E4` (dark text on it; links/badges on light theme `#115E59`; lines, progress bars, switch tracks and outlines on light theme `#14B8A6`). Grades: Again coral `#F2836B`, Hard orange `#F6A35B`, Good yellow `#F5DC5A`, Easy green `#5FD39A`. Tokens in `docs/design.md`. |
| Letter input | **Custom on-screen letter pad** (display letters, space, backspace) only on touch screens without a mouse (`pointer: coarse`), not by screen width; there cells use `inputmode="none"` so the phone keyboard stays closed, and a connected keyboard still types. Elsewhere the physical keyboard. The pad stays open after a tap and closes with Done; it sticks to the bottom, above the navigation (#40). |
| Timer | Not included. |
| App icon | #61: the owner's illustration (made with Google Gemini, Nano Banana; Google claims no ownership; not under MIT) for the large icons, the "masked grid" mark for favicon, sidebar and monochrome. Approved by the owner. The illustration is used as is for the 192, 512, maskable and apple-touch icons, the one exception to "one accent, no decoration": 192/512 cut out on transparent; maskable on white with the content within the 40% safe circle; apple-touch on white with its own padding. The small icons use the masked-grid mark from `src/shell/logo-mark.json`. #69: the 192 file is also shown in the app, decorative and without a tile: Login 96px, Setup step 1 64px, About 56px, unknown-URL page 48px. |

## License
- cubing.js stays, including its 3x3 and 4x4 solvers by Chen Shuang (the 4x4 one via csTimer), used under **MIT** (#44). In [min2phase#17](https://github.com/cs0x7f/min2phase/issues/17) cubing.js asked for another license for "the 4x4x4 reduction solver from cstimer"; the author added MIT options for min2phase, TPR-4x4x4-Solver and sq12phase ([commit](https://github.com/cs0x7f/TPR-4x4x4-Solver/commit/e432528210ddcc4fb75586a14163b172795caa9f)), and cubing.js moved the code to `vendor/mit` ([commit](https://github.com/cubing/cubing.js/commit/b4e71392)). Not stated: the answer names the TPR repository, not csTimer's file, and the csTimer folder in cubing.js still holds csTimer's GPLv3 license file. Recorded in `scripts/cs0x7f-license.txt`, which goes into `licenses.txt`.
- `licenses.txt` is made during the build from the packages in its output, not from `npm ls` (which lists unshipped packages such as `@img/sharp-wasm32`). Packages not imported as modules (fonts, Tailwind, the service worker, code copied into cubing.js) are listed by hand (#44).

## Lettering & notation
| Topic | Decision |
|---|---|
| Scheme | Speffz positions internally. **Display letters are configurable**; new users start with standard Speffz (#2); owner's scheme = Speffz with **X → Z** everywhere (corners, edges, wings, centers). Imports declare whether they use Speffz or the user's letters. |
| Wing lettering | **Scheme 1:** each face's letter goes to the wing that is *second clockwise* on that edge (face in Speffz net orientation). A=UBr, B=URf, C=UFl, D=ULb · E=LUf, F=LFd, G=LDb, H=LBu · I=FUr, J=FRd, K=FDl, L=FLu · M=RUb, N=RBd, O=RDf, P=RFu · Q=BUl, R=BLd, S=BDr, T=BRu · U=DFr, V=DRb, W=DBl, X=DLf. The full table is checked by tests, not by the owner (#3). |
| `r` notation | BLD style: `r l u d f b` = single inner slice on 4x4/5x5, `Rw` = wide, `2R`/`3R` and `3Rw` accepted; `2r`/`3r` are rejected with a clear message (sources disagree on their meaning). On 3x3, `r` means `Rw` (#3). Display in r style with a setting for 2R style. Scrambles in WCA notation. |
| Letters page | Explanation only, no practice mode. In Learn after Start here (#81) and Example solves (#82), linked from the first setup, every lesson and Settings. The picture is not in the setup itself. The rule has the Speffz letters, everything else the user's. The picture comes first, for looking up a letter (agent). "Change letters" is there also when no letter is changed (agent). Its back button goes back in the history to where it was opened, like the phone's (agent). The links to the lessons on wings and centers stay when it is opened from the setup; the phone's back button leads back (agent) (#78). |
| 3-cycle direction | Memo "AB" = buffer piece → A, A's piece → B, B's piece → buffer. |
| Notation page | A reminder for experienced cubers: still pictures of the clockwise turn, with the turning layers in colour and an arrow on each (agent). `'` and `2` are only text, explained at the top. In this order: the six face turns small in one row, slices and `Rw` on a 3x3, rotations, `r`, `Rw`, `3R` and `3Rw` on a 5x5; then brackets, commutators and examples as text (order: #95). Only the right side for wide moves and inner slices; one line says that the other faces work the same way. The title of `r` / `2R` follows "Slice notation", with the other form below it (#77). |

Letter scheme editor (Settings and first-run setup, #2, #40):
- There are no presets. Typing a letter that is already used swaps the two positions, so the scheme is always valid.
- Settings and the setup summary say "Speffz" or "Speffz, N letters changed".
- A changed letter has a coloured border and its Speffz letter small in the corner; a list below the grid names every changed letter with its own Reset.
- A message comes only after a swap, after a change that hides filled-in words, and after Reset all; it stays at the top until closed or undone, with Undo. Hidden words are counted including doubles such as AA.
- In the first setup, "Change letters" opens and closes the same grid as in Settings; it starts open if the letters already differ from Speffz.

## Methods
| Piece type | Methods | Buffer (all fixed) |
|---|---|---|
| 3x3 edges / midges | OP (T-perm, helper UL), M2 (helper UB), 3-style | OP UR · M2 DF · 3-style UF (C) |
| 3x3 corners | OP (modified Y-perm, swaps buffer E with V, on DFR), Orozco (interchange slot UBR), 3-style | OP UBL, sticker E (L face) · Orozco UFR · 3-style UFR (C) |
| x-centers | **U2** (commutators: backlog, #50) | U2: Ubl (A), helper Ufr (C), specials Urb (B)/Ulf (D) |
| +-centers | **U2** (commutators: backlog, #50), 5x5 only | U2: **Ul (D)**, helper **Ur (B)**, specials Ub (A)/Uf (C) |
| Wings | r2 only (wing comms mentioned in tips) | DFr (U), helper **UBr (A)**, r-slice specials UFr (I)/DBr (S) |

- **Fixed buffers (#48):** no screen, setting, import option or URL lets the user choose a buffer; each lesson states its buffer. 3-style uses UF and UFR because they are the most used 3-style buffers and the ones most comm sheets are written for. OP, M2, Orozco, r2 and U2 only work with their own buffer. Settings → Buffers, its route and the synced `buffers` setting are gone; a `buffers` value from an older client or backup is ignored. Center commutators are in the backlog (#50) and are not a method in the app.
- **Buffer names in lessons (#47):** the piece in writing order and the sticker's letter, such as "UBL, sticker E" and "UF, sticker C" (bg "стикер").
- **Active vs learning:** one *active* method per piece type; a multi-select *learning* list filters Learn and Trainers. New users start with OP for the 3x3 and with "None" for big cubes (#96). Choosing a method in the first-run setup makes it the only one being learned; changing it later in Settings keeps the earlier ones (#2).
- **Big cube methods can be "None" (#96):** the setup, Settings, Learn and Train show two groups: "3x3" (edges, corners) and "Big cubes (4x4 and 5x5)" (wings, x-centers, +-centers, the last marked "5x5 only"). Each big cube type can be "None", at any time; 3x3 edges and corners cannot. "None" also clears "Learning" for that type and hides it in Learn and Train, except under "All methods"; a type or group without visible methods has no heading. Choosing a method for it under "Learning" makes that method active.
  - A missing value still means r2/U2. "None" is preselected only for a new user, and the setup stores it explicitly. Whoever has data in the account but no stored methods sees r2/U2 in the setup of a new device (agent).
  - Someone who finished the setup before and has no stored methods gets the defaults stored once, when the app starts and before it syncs (agent).
  - The methods of the first setup and these defaults have no date, so any later choice in Settings wins over them. When two undated versions meet, at a login or in a merged backup, each piece type is decided by itself: "None", then the default method, then any other method; between two other methods the account or backup wins. So the order of the logins matters only for such a tie (agent).
  - If an account or backup has data but no stored methods, "None" from the first setup turns back into r2/U2 (agent).
  - An older app version reads "None" as r2/U2. If a method is changed there, "None" may be lost; accepted.
- **Flips/twists in place:** always memoed as **two targets**; tutorials also teach dedicated flip/twist algs.
- **M2 / r2 / U2 letter adjustments** (2nd target of a pair): shown as raw letters with a toggle for adjusted letters (highlighted). The trainer treats "2nd target" variants as separate cases. With "Show adjusted letters", examples get a second line with the changed letters marked (with a memo picture only at its last step, #97), and the alg table says which alg to use in the second place; the memo stays the raw one (#10).
- **Big-cube execution order:** default +-centers → x-centers → wings → midges → corners, configurable.
- **Orientation:** scrambles have **no random orientation moves**. Reference orientation white top, green front (configurable).
- **Sources:** alg tables are verified on the cube model; where community lists could be read they were compared, otherwise the algs are from search and the owner overrides where different.
  - OP (#9): setups rest on the cube model plus partial matches with community lists (the forum with the full list blocks automated reading).
  - M2 (#10): compared with Stefan Pochmann's M2 page (web archive) and Shotaro Makisumi's M2 guide (cubefreak mirror). All 16 setups outside the M slice do the same as Pochmann's, as do UF and DB (he uses `x'` where the app uses `B`). 13 of the 17 setups with BU are Makisumi's move for move; LF, DL, DR and RF are Pochmann's shorter ones; BU's alg is Makisumi's. For FU and BD, two algs from other sites are in the tips as alternatives; the app's own were not found in a readable list (BD's only in a speedsolving search result).
    - Tips (owner, #98): the long algs of I and S stay the main way; as a tip, whole pairs with UB as the interchange and the normal setup of the other target, written as steps (IJ: `M2`, `U R U'`, `M`, `U R' U'`, `M`). They work with every target outside the M slice, not next to A or Q (or C, W, or the other of I and S), nor for a last letter without a partner. C and W pairs the same way are a separate, optional tip, and work with A and Q too, but not with setups that turn the cube (`x'`, `l`, `r'`). Both use the letters as traced, not as swapped while memorizing.
    - H and N have the extra setups `u' L' u` and `u R u'`, for the normal orientation; the letters before and after decide which setup saves a rotation, with {MN} as the example (agent). Of the flip algs only the one for UF and UB, whose four `U` can all be `U'`.
  - Orozco (#11): one insert per target into UBR, the interchange `U'`, the insert undone, `U`; the second target of a pair is the same backwards, as in the community "Orozco tutorial" (Google Docs). LDB, FDL, RDB match it; for LDF, FDR, RDF, BDL it inserts to the buffer (`[U, R' D R]`, in the tips); for BDR the app's insert is shorter. Every D-face target is a D move plus DBR's insert `R2 D R2 D' R2` (the tutorial's 8-move commutators with a rotation are in the tips). The six U-layer targets and the other two stickers of UBR are specials: whole algs from the tutorial (A-perms without rotation, COLLs, twists), and the lesson also teaches an L move plus the D-layer commutator. UBR itself (B) is a target with nothing to do, so there are 21.
  - U2 x-centers (#15): setups are the shortest *clean* ones the search finds (`scripts/u2-centers.ts`; moves r u R l b f d F D, no U; clean = only the target moves into the helper spot, checked on 4x4 and 5x5 at once); ties go to easier moves (r u R, then F D d f, then l b), then the text. Specials B: `U2 [r: [f u f', U']]`, D: `U2 [f': [r' u' r, U]]` (11 moves, from search; no community U2 list could be read). Tests check every setup on both cubes and rerun the search up to four moves.
  - U2 +-centers (#16): same search generalised (`scripts/u2-centers.ts tcenter`; moves r u R F D d f M E l b S, no U; clean on the 5x5 only; ease r u R, then F D d f M E, then l b S). Specials A: `U2 [r: [f E' f', U']]`, C: `[r: [U', f E' f']] U2` (A backwards), from search. +-centers are 5x5 only: the case set has size 5 and no `alsoSizes`, own algs are checked on the 5x5 (so `3R` is the middle slice), and the lesson says a 4x4 has none. Tests rerun the search up to four moves.
  - r2 wings (#17): setups are the shortest the search finds (`scripts/r2-wings.ts`, `src/methods/r2Search.ts`; moves U R D L F B u l d f b, no r); a setup counts only if setup, `r2`, setup undone, `r2` is exactly the wing 3-cycle on 4x4 and 5x5 with every other sticker home, centers by piece. Ease U R D L, then F B u l d, then f b. K (DFl) is `l2` + Q's setup: `l2 B U' L B' U` (nothing up to five moves; owner review of #59). I: `[U': [R' F' R, b']] r2`, S: `r2 [U': [b', R' F' R]]` (I backwards), the r2 analogue of M2's I alg, from search (no community r2 list could be read). Tests rerun the search up to four moves.
- **Overrides:** every method's every case can be overridden by the user (validated before saving), with revert. Commutator methods also get generator + import + export.
  - Own algs are checked again every time they are read; ones that do not work are ignored (#9).
  - An own alg is tried as a whole alg first and as a setup second, for OP too (#9, #10). For Orozco it is an insert or a whole alg for the first target; the second target is always its inverse (#11).
  - An own M2 alg must leave the M slice half turned, like the app's (#10); the hint names "the layer that U2 turns" since M2 and U2 share it (#15).
  - Algs are checked exactly, sticker by sticker, not by colour; a set can name other cubes (`alsoSizes`) and own algs must work on all of them (U2 x-centers: 4x4 and 5x5) (#15).
  - Own OP corner algs that no longer do what the set needs are deleted at every start, not once behind a flag, so old ones from a backup or the account go too (#47).

## Parity
| Method | Basic (default) | Advanced (taught too) |
|---|---|---|
| OP edges + OP corners | edges, then the parity alg swapping UB↔UL edges and UBR↔UFR corners, then corners (#9: after an odd number of edges UBR and UFR are swapped) | memo swap |
| M2 edges + OP corners (owner's method) | parity alg | **Owner's way:** trace corners first; if odd, trace edges as if UB and UL were swapped (A↔D, Q↔E); execute edges, then corners; the last Y-perm fixes it |
| 3-style | the last edge target goes with UR and the last corner target with UBR, the J-perm at the end (same as tracing edges with UF/UR swapped, memo unchanged). With OP corners the edges are traced with UB/UL swapped; with OP edges the corners come first (#12). With M2 edges: M2's parity alg, the last corner target as a pair with UBR, then OP's parity alg (#10) | — |
| Orozco | with OP edges: corners first, no parity alg (the odd T-perms swap UFR/UBR back). With M2 edges: M2's parity alg, the last corner target as a pair with UBR, then OP's parity alg; or the edge memo swap A↔D, Q↔E and only OP's alg. With 3-style edges: a UF/UR memo swap and the J-perm. The tutorial's own M2 alg is not taught (#10, #11) | — |
| r2 wings | owner's alg `r' U2 r U2 r' U2 x r U2 r U2 r U2 r2 U2 x' r' U2` (pure alg, no extra r2 before it), taught as one alg right after the last target. Checked on 4x4 and 5x5 against cubing.js: it swaps wings UFr and DBr and undoes the half-turned r-slice centers that an odd number of r2 targets leaves. Corners and midges stay solved. After an odd number of targets it solves both, and moves only white U-face centers among themselves, so x- and +-centers stay solved by colour (tested in `u2.test.ts`, #15, #16) | none for now |
| U2 centers | add a target to make the count even (interchangeable centers); default closing target = helper (bare U2). The case set's `parity` is `U2` with `closingTarget`, labelled "Odd number of targets: add C" (x) / "add B" (+), not "Parity" (#15, #16) | — |
| 4x4 corner parity with OP | separate fix alg (owner uses this) | absorb into wing memo; both taught |

Parity interplay tests (#16, #17): `r2` + the r2 parity alg and `M2` + the M2 parity alg (M = the 5x5's middle slice, `3R`) leave +-centers and x-centers solved by colour on the 5x5; every r2 pair on 4x4 and 5x5 leaves x-centers (and +-centers) solved by colour (`r2.test.ts`); every M2 midge pair on the 5x5 leaves the centers solved by colour (`u2.test.ts`). The +-center lesson explains it in a chapter of its own.

## Tutorials
- Every tutorial has **basic + advanced** variants where they exist, and a **Tips & tricks** section (e.g. J-perms for OP edges, I/S comms in M2, memo swapping, flip/twist algs, wing comms). Algs, setups and comms are checked against well-known community sources where readable **and** verified by tests on the cube model.
- Tests check every alg in the lessons, and that every worked solve ends with a solved cube (#9).
- A chapter counts as read when the user goes on with "Next"; a lesson opens where they stopped. Lesson progress is synced and part of the backup (#9).
- Lessons are part of the main app file, not loaded separately (#9).
- An example can name its edge method; its steps are shown and tested in solving order, and parity rows show their alg (#11).
- OP corner setup examples: {C} `F2 D`, {T} `R`, {H} `D' R` and {V}; the save-moves tip is {W} then {H}, whose `D` and `D'` cancel (#47). Orozco: "In OP you started from {E}. Now you start from {C}, and {E} is a target like the others" (#47).
- Center tracing by colour (`traceCenters`, #15, #16): a piece goes to the first place of its colour, in letter order, that does not have that colour; a white piece in the buffer goes to one of the other U places that needs it (x: B, C, D; +: A, B, C), otherwise the first wrong place starts a new cycle; an odd count adds the helper.
- x-center examples are 4x4 scrambles with only an x-center memo (`@solve scramble | memo`); tests check they trace the same and end solved on 5x5 (#15). +-center examples are 5x5 scrambles with only a +-center memo: short ones with inner and middle slices, the whole solve a 40-move WCA-style scramble; tests check they trace to the memo and end with the +-centers solved, with every other piece type untouched (#16).
- Wing examples are wing-only 4x4 scrambles built as inverses of wing commutators per pair, and for odd memos the inverse of the last target and the parity alg (written without x rotations, `r' U2 r U2 r' U2 r F2 r F2 r F2 r2 F2 r' U2`, named in a tip). Tests check they trace to the memo on 4x4 and 5x5 with every center solved, and end solved. Tracing (`traceWings`, tests only): the buffer piece names the next target; a cycle break goes to A if it is wrong, otherwise to the first wrong place in letter order (#17).
- Commutator tips: x-centers {BC}, {DC} (#15); +-centers {CB} `[r: [U', f E' f']]`, {AB} `[U2 r: [f E' f', U']]` (#16). Commutators as a method stay in #50.

### Start here (#81)
- A guide in five chapters, first in Learn, for the first blind solve. One path: OP for edges and corners, whatever the user has chosen, and it changes no method. M2 is named as the next step.
- Corners as words and a story, edges as sounds, said to be a common way and not the only one. Example words, sounds and the story are English in both languages. The user's own word comes first; a pair with changed letters has no example. The story is shown only when all its words are the examples (agent). Edge pairs show a sound and a word (agent).
- The first solve is a checklist of five stages that the user ticks. The current stage is the first one not ticked, and is open. The open stage is in the address, so that the way back from the scrambler leads to it (agent). Opening the scrambler from a stage changes the event that it remembers (agent).
- "When a solve fails" shows still pictures. Each comes from a whole OP solve on the cube model with that mistake, and tests check every cause in the text on three solves.
- Two other edges and two corners swapped means a letter left out **while solving**. If it was already missing in the memo, the parity decision is wrong too, and then the corners are right and three or four edges are wrong, always with UB and UL. The text says so above the pictures and under "Three edges wrong" (agent).
- The header's back button in a lesson opened from the guide leads back to the guide, also after other chapters and algs. The lesson keeps the guide's address in the history state (agent).
- The card on Home is for everyone, until it is closed or all stages are done. From chapter 3 on, or after the first tick, it shows the current stage. Closing is for good and syncs; the guide stays in Learn.
- Once every chapter is read, the guide opens at the stages while any are left (agent).
- Ticks and the closed card are records of kind `lesson`, like finished chapters (`start/stage-…`, `start/closed`), so sync, backup and the backup reminder treat them the same, without a database change (agent).

### Example solves (#82)
- Ten whole solves with OP for edges and corners, done with open eyes, in Learn below Start here and linked from its stage "A whole solve, eyes open". Guided step by step, with a picture of the cube after every letter. Only the scramble, the two memos and the story are stored; the rest comes from the cube model.
- Each solve adds one thing: solved pieces, more letters, a cycle break in the edges, one in the corners, parity, a cycle that ends on another sticker of its first piece (solve 6, agent), a flipped edge, a twisted corner, everything, a random scramble. Tests check that nothing appears before its turn. The first nine are random states found by a search for these features and for pairs with natural example words; the tenth is the first scramble that the scrambler gave (agent).
- The memos are traced from the scramble. The parity alg comes between edges and corners. The app's setups, also when the user has own algs.
- Edges show only sounds, and a word only if it is the user's own; a single last corner letter has an example word too, a single last edge letter is just said (agent).
- "My cube looks different": setup not undone, undone with every move the wrong way, its last move left out, another sticker of the same piece. Those that leave the cube right (such as half turns the wrong way) are left out. For parity: the alg left out or done twice, or a T-perm instead (agent).
- The moves of the T-perm or Y-perm are in small letters under every step, since the Y-perm is not the usual one (agent).
- Finished marks (`solves/3`) and places (`solves/3-place`: part, letter, steps since that letter) are separate records of kind `lesson`, so a place saved on another device cannot take a mark away. No database change (agent).
- "Start again" is in the header after the first step. The link to the next solve comes with the last step (agent).

### Multiblind (#83)
- A guide in four chapters, the last entry in Learn, below the lessons and always visible. Theoretical: its readers already solve one cube reliably. No checklist, no stages, no tool for places or routes.
- Only the regulations are stated as facts, with links to Article H and 9f12c and their date next to the links. The first paragraph does not mention the WCA (#95). Memory advice says what speaks for each choice, and that everyone keeps what works best for them.
- Starting point: one room per cube, two letter pairs per spot, corners before edges, edges on a new spot, about six spots per room.
- The example spot has the corner words of LN and PI, which belong to four different corners and to no buffer, so it fits every method (agent). With a word of the user or changed letters, a line to make an own scene replaces the example scene (agent).
- Linked from the MBLD scrambler, right below the number of cubes. The header's back button leads back to where the guide was opened, also after other chapters; from MBLD it also keeps the way back to a stage of the first solve, and so does the guide's last link to MBLD (agent). "Finish" goes to Learn, as in lessons (agent).
- A link to another website has an arrow, and a text for screen readers (agent).

## Memo checking / tracing: closed
Checking the user's own memo, and tracing the user's scrambles (#8, #18), are not wanted in the app: people experiment with their eyes open, and prefer to hold a cube rather than a phone. Both issues are closed. The scrambler shows scrambles only. Tutorials use fixed, checked worked examples; how their memos are traced is shown in the memo pictures (#80).

## Letter pairs
- One word + optional note per pair; no word suggestions (#6, #31). Same word on two pairs allowed with a warning. An empty word cannot be saved.
- A word belongs to the letters shown, not the stickers. After a scheme change, words of a letter no longer used are kept but hidden, and come back with the letter (#5).
- Changing the word resets its flashcard; editing the note keeps it. "Clear pair" (confirmed) removes word + card, keeps review logs; giving it the same word again continues the card (#7).
- Import preview: new / changed / invalid, "overwrite changed" toggle on by default. An imported row without a note keeps the existing note. Files that are not UTF-8 are read as Windows-1251, or Windows-1252 when that gives mixed words (#5). CSV export.
- All 576 pairs listed; progress counts 552 (doubles excluded). Layout: **sections** (one section per first letter, 6-column grid, A–Z jump bar with 44px buttons that scrolls sideways, search, "Only empty" toggle); the 24×24 matrix was rejected.
- Scrambler event picker: all six types visible at once (3×2 grid), no horizontal scrolling.

## Flashcards (FSRS)
- Separate cards per direction; word→pair off by default. A new word → pair card waits until the day after its pair → word card (#7).
- Day starts 04:00 local; new-card limit (default 20) per account.
- New cards in fill order (setting: alphabetical / random); fill order = when a pair was last saved (#7).
- Weak = last grade Again or Hard.
- Waits in the learning steps (1 min, 10 min) are real: a card is never shown before it is due. Due and new cards fill the time; when only waiting cards are left, the session ends with "Done for now" and a countdown, however short the wait. Nothing starts by itself on an end screen, a Continue button appears; no "Show now", no notifications (#75).
- Home counts only what can be started now. "Done for now" offers a drill of all cards (agent, #75).
- A card in its learning steps whose last review is in the future (a device with a wrong clock) counts as ready, after due and new cards (#75). A learned card with such a review keeps its date, since it would otherwise come back for ever (agent, #75).
- Desired retention 0.90. No fuzz, so two devices reach the same dates (#7).
- Each review stores the word; a card uses only the reviews of its current word, so devices agree without comparing clocks, and going back to an earlier word brings its progress back (#5, #7).
- "Learned" = past its first learning steps; "retention" = share of learned cards remembered in the last 30 days, as Anki users expect (#7).

## Algorithm trainer
- A pure drill, for every method (#99): the letter, its moves on the cube, the next one. No spaced repetition, grades, "to do" badges, statistics, setup scramble, choice of cases, own lists or table of cases, and nothing is saved. It replaces the trainer of #13.
- One drill per case set (letters for OP, M2, Orozco, r2 and U2, pairs for 3-style), started with one tap. Order: random and without an end; every case once before any repeats, and never the same one twice in a row, also from one round to the next. Only a choice of letters with a single pair repeats it (agent). Reloading starts a new round (agent).
- Parity, flips and twists are in the same drill. Parity: OP, M2, 3-style and r2; for U2 the closing `U2`, shown as "Odd number of targets: add C" (or B). Orozco has no parity case, since its parity depends on the edge method; its N and Q are ordinary targets.
- Flips and twists are the algs of the lesson tips, shown by their pieces: "Flip UF UB" for OP edges and M2; "Twist UFR UFL" with the direction, both ways for OP corners, and for Orozco only the one that its lesson has (agent). The 22 edge flips and 42 corner twists of 3-style keep their letters, marked "Flip" or "Twist".
- A "2nd target" case where the second target of a pair uses another alg: M2's C, I, S, W, r2's I and S, U2's specials (x: B, D; +: A, C), every Orozco target. Helper cases that do nothing (M2 A, Orozco B, r2 A, U2 x: C, +: B) are left out; r2 has 22 targets (#13, #17).
- 3-style can be limited by first letter, second letter or both, and by nothing else. Flips and twists that match are included; parity only when no letter is chosen (#99).
- A tap on the card, "Show algorithm" or the down arrow shows the alg: the user's own if there is one. "Next" is always at the bottom right, over the whole width once the alg is shown; Space, Enter and the right arrow do the same. A key that is held down and a double tap do not skip cases (agent, #99).
- `/train/<type>/<method>` is the drill; for 3-style it is the choice of letters, and its drill is `…/session`. The old addresses of sessions, Specials and lists lead to the drill (#99).
- Old grades (`reviewLog` ids that start with `alg/` or `drill/`) and lists (`algList`) stay stored, synced and in backups, but nothing reads them, and they do not count for the backup reminder. No migration, no deletion; the kind `algList` must not be used for anything else (#99).
- Lists the methods being learned, in the same two groups as Learn (#96), with an "All methods" switch like Learn (#13). A drill for wings or centers also says at the top that it is for big cubes (agent, #99).
- Cases shown as letters; setting to add sticker positions.

## 3-style generator
- `[setup: [A, B]]`, outer layers and M E S only, no wide moves or rotations; insert up to three moves, interchange one, either way round, setup up to three moves; the interchange is not on the axis of the insert's first or last move (#12).
- Ranking by cost: moves after cancelling (STM, M counts one), plus half a point per penalty point (R U D M 0, F E S 1, L B 2, +1 for F2/L2/B2), plus 1 if the last setup move is on the axis of the commutator's first move; then fewer moves, shorter setup, the text. Deterministic (#12).
- Not cross-checked against community comm sheets (none for UF/UFR could be read); every alg is verified on the cube model, and the owner can replace any (#12).
- A pair backwards is the inverse: `[S: [A, B]]` → `[S: [B, A]]` (#12).
- Two targets on one piece (a flip or twist with the buffer) are pairs of the set too: 22 for edges, 42 for corners, each `[S: [X, U]]` where X turns only the buffer within the U layer (edges `F E F2 E2 F`, found by search; corners the twist from the OP lesson). Pairs that do the same share one alg (#12).
- Only the UF and UFR sets are bundled; there is no generation for other buffers. They are precomputed by `scripts/three-style.ts` into two JSON files in `src/methods`, loaded only when a 3-style Algorithms tab or pair opens (own file, precached). Tests verify every alg and rerun the corner twist search (#12).
- The Algorithms tab of a pair set shows one first letter at a time (chips, kept in the address), or the pairs that start with what is typed, in the user's letters (#12).
- Import: no buffer field; strict validation; preview with "Replace all" (default, replaces own algs too) / "Keep mine" (only pairs without an own alg). Pairs not in the sheet stay; a cell equal to the app's alg removes the own alg (#12).
  - Grid vs list: a grid when its first row of more than one cell (one-cell title rows skipped) has at least two targets after the first cell; otherwise one pair per line, the alg after a comma, semicolon, tab, colon or first space. Tabs win over `;` and `,`; separators inside brackets do not split, except tabs, which always split; a line with an unclosed bracket is split again without brackets. Diagonal cells such as `-` or `x` are skipped.
  - Targets: single letters are the user's letters or Speffz (chosen as in the pair import, own letters first); two or three face letters are sticker names (`UBL` and `BUL` are two stickers of one corner). A list pair of sticker names is `UB UR`, `UB-UR` or `UBUR`.
  - Every cell gets the own-alg check. A target on the buffer piece is listed once per row or column; an alg that cycles three pieces without the buffer is "for another buffer"; either makes the preview say the sheet may be for another buffer (#48).
  - Transposed: when more cells are right with targets swapped, the preview says so and offers a toggle to read the whole sheet swapped; a new sheet, file or emptied field turns it off.
  - Imported algs store `source`: `{ from: 'file', name }` or `{ from: 'paste' }`; the pair's page says "Imported from …". An alg typed later has none.
- Export: a grid in the user's letters, rows = first target, the buffer name (`UF`, `UFR`) in the corner, own algs where there are any; it imports again unchanged. Import and export are two buttons above the pair list (#12).

## Scrambler
- 3BLD, 4BLD, 5BLD, MBLD (N cubes), corners-only, edges-only; no orientation moves.
- Corners-only / edges-only never have parity.
- 5x5 scrambles are 60 random moves picked by the app, not cubing.js (no random-state 5x5 solver; WCA uses random moves too; saves 210 KB) (#14).
- MBLD: list of N scrambles only, copy all. Changing the number of cubes adds or removes cubes at the end; cancelling goes back to the set before (#14).
- No memo checking or trace. Screen stays awake while a scramble is shown (setting, on by default). No progress marker / text-size control.
- Every event shows its latest scramble until "New scramble"; the 20 sets before these, of all events together, are on a page of their own. Kept on device only, in a database of their own that logout, sync and backups do not touch (#14).
- The next scramble is made ahead, and 4x4 has its own worker (#14).

## Data & sync
- Offline-first IndexedDB (Dexie) + Supabase (Postgres + auth), last-write-wins per record with natural-key ids.
- One `records` table for all kinds of data (settings, pairs, algs, review logs): one access rule, one sync path, no migration per feature. The account numbers every accepted change per user; that number, not a server time, is the sync position (#4).
- Login: 6-digit email code first, in every browser; the link in the same email is a secondary way, and works only in the browser that asked for it (#4, #30, #71). In the home-screen app the page says that the link opens the browser, so use the code. No OAuth in v1.
- Accounts are invite-only for now: said on the login page before sending, and again when an unknown address is refused (`otp_disabled` or `signup_disabled`). No link to ask for access; the whole app works without an account (#71).
- On a new device login comes first, and settings from the account skip the setup (#4). Methods of a setup done before logging in give way to the account: see Methods (#96).
- After a sync the account state reads `lastSync` and unsent changes itself, not only through the `liveQuery`, which can miss the last write; sync failures are logged to the console (#73) (agent).
- Second device: automatic merge. Logout asks "Keep data on this device?" (default No); not keeping also shows the first start again (#4). Local data is tied to its owner account; a different account wipes it first.
- Settings sync except UI language and theme (per device).
- Review conflicts: append-only review logs, card state rebuilt by replay.
- Export everything as one JSON backup; restore offers merge (default) or replace. Merge keeps the newer version of each record, except for methods without a date (#96). Replace also deletes on the user's other devices, and needs a connection when logged in (#4).
- Data without an account (#71). Real data: pairs, own algs and comm sheets, reviews of letter pairs (not settings, lesson progress, or the grades and lists of the old alg trainer, #99). When real data first appears, the device asks once for persistent storage (no app UI). Without an account (an expired login counts as an account), Home shows a backup reminder 30 days after the later of the first real data and the last full JSON backup; it downloads the backup, links to "Log in to sync" and can be closed for 30 days. CSV exports do not count. On iOS, Safari and the home-screen app keep separate data, so each has its own reminder.

## Tech stack
React + TypeScript + Vite, vite-plugin-pwa, Tailwind CSS, react-i18next, Dexie, supabase-js, ts-fsrs, cubing.js (scrambles, 3x3 solver), own TS cube model, Vitest, Playwright, GitHub Actions.
- Parts of cubing.js the app does not use are left out of the offline copy (46 KB compressed instead of 1 MB more) (#14).
- `RouterProvider` comes from `react-router/dom`, not `react-router`: only that one passes `flushSync` to React DOM, without which radio buttons that write the address undo the click (#15).

## Working agreement for development
- The owner does **not** review PRs or alg tables. A code-reviewer agent reviews every PR; findings are fixed, then the PR is merged once CI passes.
- `main` is protected: PR required, the `ci` check must pass, no human approval required, no force pushes.
- Alg tables are verified by community sources + cube-model tests. The owner overrides individual algs in the app if they differ.
- Questions that come up during development: pick the most sensible option, record it in the right section here with the issue number and a short reason, marked "(agent)" from now on, keep going, and list it in the final report.
- Milestones M1–M5 run without stopping; a short summary after each.
