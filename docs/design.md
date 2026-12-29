# Blind Learner — design

Approved by the owner on 2026-12-21 (issue #20). Every UI issue follows this document and the prototype.

- **Prototype (source of truth for layout):** https://claude.ai/artifact/3vDdVwxAiEMdVGK7WB6qBX — approved version `1797808578-9908`, page **Prototype**. Every screen has tweaks for theme (dark / light) and language (en / bg); Play mode clicks through the links between screens.
- **Direction:** Night Focus — dark-first, calm, for long memo sessions. One accent, no gradients, no decoration. The one exception is the owner's illustration on the large app icons (#61), also shown in the app on Welcome (#112), Login, Setup step 1, About and the unknown-URL page (#69).

## Colour tokens

Semantic CSS variables; components never use raw hex.

| Token | Dark | Light | Use |
|---|---|---|---|
| `bg` | `#0E1116` | `#F4F6F9` | page background |
| `surface` | `#171B22` | `#FFFFFF` | cards, inputs, list groups |
| `surface-2` | `#1F2530` | `#E9EDF2` | keys, chips, segmented-control track, dividers inside cards, unfilled progress |
| `border` | `#2A313D` | `#D3DAE3` | card and input borders, secondary buttons |
| `text` | `#E8ECF2` | `#12161C` | body text |
| `muted` | `#9AA4B2` | `#566173` | secondary text, inactive nav |
| `accent` | `#99F6E4` | `#99F6E4` | **fills with text on them**: primary buttons, selected chips, badges, due card, pressed key |
| `on-accent` | `#0E1116` | `#12161C` | text/icons on `accent` (and on the strong teal) |
| `accent-strong` | `#99F6E4` | `#14B8A6` | **fills and lines without text**: progress bars, switch track (on), focus/selected outlines, radio rings, tab underline, caret, filled matrix cells |
| `accent-text` | `#99F6E4` | `#115E59` | links, active nav item, "custom" badge outline, success messages |
| `again` | `#F2836B` | `#F2836B` | grade Again (coral) |
| `hard` | `#F6A35B` | `#F6A35B` | grade Hard (orange); warnings (e.g. transposed sheet) |
| `good` | `#F5DC5A` | `#F5DC5A` | grade Good (yellow) |
| `easy` | `#5FD39A` | `#5FD39A` | grade Easy (green) |
| `danger` | `#F2836B` | `#B3261E` | destructive actions, validation errors |
| `info` | `#7CC4FF` | `#1D5FA8` | syncing state, info text |
| `sticker-white` | `#F4F6F8` | `#F4F6F8` | cube pictures; which face has which colour follows the orientation setting (#120) |
| `sticker-orange` | `#FF8A1F` | `#FF8A1F` | cube pictures |
| `sticker-green` | `#22B35E` | `#22B35E` | cube pictures |
| `sticker-red` | `#E5484A` | `#E5484A` | cube pictures |
| `sticker-blue` | `#3F7FF2` | `#3F7FF2` | cube pictures |
| `sticker-yellow` | `#FFD92E` | `#FFD92E` | cube pictures |
| `sticker-grey` | `#3C4553` | `#AEB8C5` | stickers that the picture is not about; letters on them in `text` |
| `on-sticker` | `#0B0E13` | `#0B0E13` | letters on the six colours |
| `cube-body` | `#07090C` | `#07090C` | the cube between the stickers |

Grade buttons always use dark text `#0E1116` in both themes. The four grades go coral → orange → yellow → green and also step up in lightness, so they differ by more than hue; each also carries its label.

**Contrast (checked):** text on `accent` ≥ 14:1; `accent-text` on light `bg` 7.0:1; grades with dark text ≥ 7.4:1; `muted` ≥ 5.3:1 on `bg`, `surface` and `surface-2` in both themes. Letters on stickers ≥ 4.5:1, checked by a test. Target WCAG 2.2 AA in both themes.

**Known gap:** light-theme `accent-strong` `#14B8A6` is 2.3:1 against `bg` (2.1:1 on `surface-2`), under the 3:1 that AA asks for lines and controls. Owner's choice; if it fails review, `#0D9488` (3.5:1 / 3.2:1) is the drop-in replacement.

## Typography

Self-hosted, subset to Latin + Cyrillic, precached by the service worker.

- **Inter** (400, 500, 600, 700) — all UI text.
- **JetBrains Mono** (500, 700) — letters, letter pairs, notation, algs, scrambles, buffers.

| Role | Size / line height | Weight |
|---|---|---|
| Screen title (tab roots) | 24px | 700 |
| Sub-page title (header) | 16–18px | 600 |
| Section heading (small, muted) | 13px | 600 |
| Body / list rows | 15px / 22–23px | 400–500 |
| Secondary / hints | 12–13px / 17–19px | 400 |
| Bottom-nav labels, badges | 11px | 600–700 |
| Big numbers (due counts) | 40–56px | 700 |
| Pair on edit/override screens | 48–56px mono, letter-spacing 6px | 700 |
| Flashcard / trainer target | 96px mono | 700 |
| Scramble | As large as fits in the card, and above the buttons that cover its end in a low upright window, in whole px up to 40px, at least 22px (3x3), 17px (4x4), 15px (5x5): the exception to the fixed sizes. Mono, line height 1.55. In multiblind 18px / 28px, in the previous scrambles 14px / 21px (#131) | 500 |
| Algs in lists | 13–16px mono | 500 |

Cubing jargon (M2, OP, U2, r2, buffer, Scramble, parity, commutator…) stays in English in the Bulgarian UI.

## Layout

- **Breakpoints:** 360 (phone, designed at 390), 768 (tablet), 1280 (desktop).
- **Phone:** content padding 20px; fixed bottom nav with 5 tabs — Home, Learn, Pairs, Train, Scramble (icon + label, active tab in `accent-text`, `aria-current="page"`). Settings is the gear on Home; sync status is an icon in the Home header.
- **Desktop (≥1280):** 232px left sidebar with the same 5 sections + Settings + sync status at the bottom; content max-width 960px. List/detail screens (letter pairs) show the list and the editor side by side.
- **Phone sideways, scrambler** (window up to 480px high, wider than high, 480 to 1279px wide): the six events in one row, below them the card with "Copy" and "New scramble" in a column next to it. The card ends 12px above the navigation, or grows with a long scramble; the sentence on holding the cube is below it. "Back to practice" is in the header. The page keeps clear of the camera. Multiblind keeps its layout (#131).
- **Sub-pages:** header with a 44px back button and title; primary actions in a bottom bar (Cancel + primary, 54px tall, primary twice the width).
- **Spacing scale:** 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32px.
- **Radii:** 6–8px badges and keys · 10–12px chips, small buttons, inputs · 14px buttons · 16px cards and list groups · 20–24px hero cards (flashcard, scramble) · 999px pills.
- **Touch targets:** ≥ 44px everywhere; primary buttons 52–54px; grade buttons 64px. Exception: the stickers of the letter picture, which are smaller. A tap on the 3D cube marks the tapped piece, or beside the pieces the nearest letter; so does a tap on the flat cube where it stands alone (#98); the arrow keys reach every letter, and the letters are also there as text (#76).

## Components

All shown on the **Components** board of the prototype unless noted.

| Component | Notes |
|---|---|
| Button | primary (`accent` + `on-accent`), secondary (border), disabled (`surface-2` + `muted`), danger (outline `danger`) |
| Bottom nav / sidebar | 5 sections; see Layout |
| Header | back (icon button with `aria-label`) + title; optional trailing action |
| Card / list group | `surface`, 1px `border`, radius 16, rows separated by `surface-2` lines, rows ≥ 44px |
| Segmented control | `surface-2` track, selected segment `surface`; `role="radiogroup"` |
| Choice chips | pill, selected = `accent` fill; wrap, never scroll sideways |
| Piece groups | "3x3" and "Big cubes (4x4 and 5x5)" as 16px semibold headings, the piece types below them in 13px `muted`; in the setup, Settings, Learn and Train (#96). In Learn the card on multiblind has the heading "More than one cube" in the same style (#124) |
| Event grid | Scrambler: 3×2 grid of all six events, no horizontal scrolling; one row on a phone held sideways (#131) |
| Number of cubes | Multiblind: label with − / number / + on the right. After a number that is not allowed, "1 to 100 cubes" in 13px `danger` under the label, where nothing moves (#131) |
| Switch | 52×32, track `accent-strong` when on, knob `on-accent`; `role="switch"` |
| Radio row | ring + dot in `accent-strong` |
| Badges | Active (filled), custom (outline `accent-text`) |
| Progress bar | 4–6px, `surface-2` track, `accent-strong` fill. In the flashcards a second part, `accent-strong` at 40%, for the cards that still come back (#129) |
| Letter pad | 6-column grid of the user's display letters (A–W + Z), backspace, primary action; physical keyboard also works |
| "Use this one" | Below an alg in the tips, inside its box: text button in `accent-text`, 44px high. Once in use "You use this one" in `muted`, and "Undo" next to it until the page is left. An error below, in `danger` (#127) |
| Pair cell | mono pair + word (ellipsis), doubles dimmed and disabled, selected = `accent-strong` outline |
| Pair editor | A pair without a word: "Save and next" or "Skip" (primary, whole width), below it "Cancel" and "Save" (secondary, equal width, 44px, 14px). Any other pair: "Cancel" and "Save" (primary, twice as wide). "AB saved." at the right of the next pair's letters, 14px semibold in `accent-text` (#130) |
| Flashcard / trainer card | big mono target, tap anywhere to reveal |
| Correcting a flashcard | "Edit" below the answer, 14px semibold in `accent-text`, 44px high. Opens a dialog with the pair in 40px mono, word, note, "Cancel" and "Save" (#130) |
| Alg drill | No progress and no end. Card with the letter in 88px; "2nd target", "Flip" and "Twist" as an `accent` pill above it, for Orozco "1st target" too, both only in "Both" (#119); parity and flips named by pieces in 36px, a longer sentence in 24px. Bottom: "Back" (text, 14px semibold in `accent-text`, `muted` on the first case, 44px high) on the left in a line of its own (#127), below it "Show algorithm" (`surface-2`) and "Next" (primary), equal width, 64px; once the alg is shown, "Next" has the whole width. With a mouse, a 13px line names the keys (#99), in the flashcards too (#127) |
| Choice before a drill | 3-style: a list group with the two letters. Orozco: choice chips "1st target", "2nd target", "Both". The primary button below starts the drill (#99, #119) |
| Grade bar | 4 buttons Again / Hard / Good / Easy with next interval |
| Alg field | mono textarea; live validation message (success in `accent-text`, error in `danger`) |
| Import preview | counts (new / changed / invalid or valid / invalid / empty), options, invalid rows with reasons, primary "Import N …". For letter pairs also how many flashcards start over, and for a grid an example of how it was read with "Swap first and second letter" (#126) |
| Toast | inverted (`text` background, `bg` text), optional Undo |
| Import message | Looks like a toast, but in the page, above the list, for algorithms after the first letters (#128): "280 algorithms imported, 14 left out", Undo, close. Stays until closed (#126) |
| Dialog | log-out "Keep data on this device?" (default off); login with another address: "Download backup" and "Cancel" (secondary), "Continue" (`danger`), stacked on a phone, the focus starts on the first (#123) |
| Sync states | synced, syncing, offline, failed — cloud icon with glyph + colour. After an expired login, the cloud on Home is a button with the text "Log in again" instead: outline and text in `danger`, 13px semibold, 44px high; next to the longest greeting it just fits at 360px (#135) |
| Refused address | Login: directly below the message "Continue without an account" (primary) with its hint, then "Send me an email" (secondary). The buttons stay there until the address is changed (#135) |
| Cube picture | 3D cube or flat cube, still. Stickers in their colour or grey, with a letter or an `accent` outline; colour is never the only signal (#76) |
| Move picture | Solved 3D cube before a quarter turn: the turning layers in colour, the rest grey, an `accent` arrow with a `cube-body` edge on every layer. Small, in a grid with the move below and a label for screen readers: six in a row, on a phone four for a 5x5 (#77, #114) |
| How to hold the cube | One sentence with the text link "I hold it differently" next to it, 13px `muted`: in the scrambler below the card, for multiblind and the previous scrambles above the list. On the Letters page only the link, below the text (#120) |
| Letter picture | 3D cube, text about the marked piece, "Show the back" / "Show the front", flat cube as a map, letters of every face as text (closed at first). One tab stop: radio inputs underneath, with arrow keys (#76) |
| Flat letter picture | The same without the 3D cube and its button: flat cube (max 384px), text about the marked piece, letters as text. In the 3x3 lessons (#97) |
| Letters page | In the path a short text on Speffz first, elsewhere below the picture. The Edges / Corners switch, letter picture, the user's changed letters with "Change letters", and the key ideas. A text link in the header of every lesson leads here (#78, #113) |
| Alg picture | 3D cube (max 240px) with the flat cube below it (max 320px) for every step; only the pieces concerned are coloured. Arrows and marks in `accent` with a `cube-body` edge: on the flat cube all of them, on the 3D cube only between visible stickers; a round sign on the piece for a flip or twist. Text below with the step, its moves and what happened (#79) |
| Still steps | Two pictures side by side, four next to each other from 672px; before and after of a big cube are below each other on a phone (#79) |
| Step by step | One picture, then "Step 2 of 5" and the text, which is announced, then Back and Next (equal width). The space for the text fits the longest step, so the buttons do not move. All of it fits between header and navigation from a height of 664px; the picture gets smaller if needed. At the ends a button is `aria-disabled` and keeps the focus (#79, #111) |
| Memo picture | Step by step on the flat cube (max 384px), with larger letters (28 on a sticker of 26, about 14px on a 5x5 at 360px). The sticker to look at and its target have an `accent` outline and a letter, with an arrow between them. Below: the memo in pairs, new letter on `accent`, at the last step the adjusted memo with its label if the setting is on, then the text (#80, #97). The card above has only the scramble |
| Continue card | Home, below the backup reminder: `accent` fill, radius 20, "Continue", "Step 4 of 8: OP corners" in 18px bold, the chapter; the whole card is a link, with a 44px close button in the corner (#81, #100). After closing, a toast below the header with "Undo". Next to the card and without words, "Add words" is a secondary button (#125) |
| Learning path | First in Learn: a list group of eight rows with a circle of 28px (number, `accent-strong` ring for the current step, `accent` fill with a check when done), title, progress, and "Open" in `accent-text` for what "Next" has left unfinished (#100). As one closed row (#128): see "Closed row" |
| Closed row | A card with a button over its whole width: title (semibold), optional line in 13px `muted`, chevron down, or up when open. What it opens is in the same card, below a line. In Learn "The way to your first blind solve" with "Step 5 of 8: OP edges" or "8 steps"; in the Algorithms tab of 3-style "Buffer, parity, import and export" (#128); in the practice of OP corners "With a 2x2 or a normal scramble", above the stages (#132) |
| Find a pair | Label and field in one line, directly below the tabs, then the first letters as choice chips. While typing, the chips give way to the result, or to one sentence in `muted` that says why there is none (#128) |
| Step bar | At the top of every step: eight lines of 4px, `accent-strong` up to the current one, and "Step 4 of 8" in 13px `muted`. At the end of a step "Next: OP edges" (primary, twice as wide as "Previous") (#100) |
| Checklist | Progress bar and "1 of 2 done", then a list group with one open stage. Circle of 28px: number, `accent-strong` ring for the current one, `accent` fill with a check when done. Inside: text, when to go on, "Open the scrambler" and "I've done it" (both secondary, because "Next" below is the primary one) (#81, #100), and the text link "Some pieces are wrong?" (#124) |
| Line between parts | 1px `border` over the text width, with a little more space than between paragraphs, where a new thought starts in a chapter. `aria-hidden` (#101) |
| Pair words | Rows with the pair in mono and its word; for edges the sound first. Own words are marked "your word". The story, or the scene of a spot in the memory palace, is below in italics on `surface-2` (#81, #83) |
| Link to another website | Text link with an arrow to the top right, and "(opens another website)" for screen readers (#83) |
| Failure pictures | Two columns, four from 768px. A tile is a button with the 3D cube, the flat cube and a title; the open one has an `accent-strong` border, and its causes are below its row over the whole width, with "Open the scrambler" (secondary) at the end (#81). After a tap the page scrolls only as far as needed for the picture and its first cause (#124) |
| Example solve | Uses the whole height, from 768px width at most 820px, without the bottom navigation: header with "Start again", parts, picture, text, a text link for help, Back and Next at the bottom. The picture takes the height that is left, at least 180px. At the last step the link to the next solve takes the place of Next (#100). "Compare after every letter" in the OP lessons looks the same, without parts and "Start again", and with "Back to the lesson" at the end (#132). Parts are 5 or 6 equal buttons of 44px with 11px labels under a 4px line, `accent-strong` up to the current one (#82) |
| Moves of a letter | Setup, the name of the swap alg in `accent-text`, the undo; the swap alg itself below in 11px `muted` (#82) |
| Likely mistakes | A card for each: 3D cube and flat cube on the left, title and moves on the right; two columns from 768px. "None of these?" on `surface-2` at the end, "My cube is right again" at the bottom (#82) |
| Welcome page | Before the setup, without navigation: illustration (128px), name, two short paragraphs, centred. At the bottom "Get started" (primary), "I have an account" (secondary) and the text link "Restore a backup" in `accent-text`, with a possible error above it (#112) |
| Empty state | dashed border, title, one line, one link |

## Screens

Prototype boards (page **Prototype**), in canvas order:

1. Login (email → 6-digit code, continue without account) · First-run setup (letter scheme, active methods, summary) · Home
2. Letter pairs — **sections layout (chosen)** · ~~matrix layout (rejected)~~ · Edit pair · Import preview (pairs) · Flashcard review · Review done
3. Learn · Notation (3x3 / big cubes) · Tutorial (M2: Lesson / Algorithms / Tips & tricks; Basic / Advanced parity) · Case table (3-style) · Override alg · Import preview (comm sheet)
4. Algorithm trainer sets · ~~spaced repetition, filters~~ (replaced by the alg drill, #99) · Algorithm trainer case · Scrambler · MBLD
5. Settings · About & licenses · Components
6. Desktop Home · Desktop Letter pairs

## Accessibility rules

- Real `<button>`, `<a href>`, `<input>` + `<label>`; `aria-label` on icon-only buttons; decorative SVG `aria-hidden`.
- Visible focus ring: 2px `accent-strong` outline, 2px offset.
- `prefers-reduced-motion`: no slide/flip animations, instant state changes.
- Colour is never the only signal (grades have labels, errors have text).

## Tailwind theme

Tailwind v4, CSS-first. Theme switching by a `data-theme` attribute on `<html>` (`dark`, `light`; "Auto" follows `prefers-color-scheme`). The tokens above, fonts, radii and breakpoints are defined in [`src/index.css`](../src/index.css).

Usage: `bg-surface border border-border rounded-card`, `bg-accent text-on-accent`, `text-accent-text`, `bg-good text-on-grade`, `font-mono`.
