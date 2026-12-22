# Blind Learner — design

Approved by the owner on 2026-12-21 (issue #20). Every UI issue follows this document and the prototype.

- **Prototype (source of truth for layout):** https://claude.ai/artifact/3vDdVwxAiEMdVGK7WB6qBX — approved version `1797808578-9908`, page **Prototype**. Every screen has tweaks for theme (dark / light) and language (en / bg); Play mode clicks through the links between screens.
- **Direction:** Night Focus — dark-first, calm, for long memo sessions. One accent, no gradients, no decoration.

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

Grade buttons always use dark text `#0E1116` in both themes. The four grades go coral → orange → yellow → green and also step up in lightness, so they differ by more than hue; each also carries its label.

**Contrast (checked):** text on `accent` ≥ 14:1; `accent-text` on light `bg` 7.0:1; grades with dark text ≥ 7.4:1; `muted` ≥ 5.3:1 on `bg`, `surface` and `surface-2` in both themes. Target WCAG 2.2 AA in both themes.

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
| Scramble | 22px (3x3), 17px (4x4), 15px (5x5) mono, line height 1.55 | 500 |
| Algs in lists | 13–16px mono | 500 |

Cubing jargon (M2, OP, U2, r2, buffer, Scramble, parity, commutator…) stays in English in the Bulgarian UI.

## Layout

- **Breakpoints:** 360 (phone, designed at 390), 768 (tablet), 1280 (desktop).
- **Phone:** content padding 20px; fixed bottom nav with 5 tabs — Home, Learn, Pairs, Train, Scramble (icon + label, active tab in `accent-text`, `aria-current="page"`). Settings is the gear on Home; sync status is an icon in the Home header.
- **Desktop (≥1280):** 232px left sidebar with the same 5 sections + Settings + sync status at the bottom; content max-width 960px. List/detail screens (letter pairs) show the list and the editor side by side.
- **Sub-pages:** header with a 44px back button and title; primary actions in a bottom bar (Cancel + primary, 54px tall, primary twice the width).
- **Spacing scale:** 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32px.
- **Radii:** 6–8px badges and keys · 10–12px chips, small buttons, inputs · 14px buttons · 16px cards and list groups · 20–24px hero cards (flashcard, scramble) · 999px pills.
- **Touch targets:** ≥ 44px everywhere; primary buttons 52–54px; grade buttons 64px.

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
| Event grid | Scrambler: 3×2 grid of all six events, no horizontal scrolling |
| Switch | 52×32, track `accent-strong` when on, knob `on-accent`; `role="switch"` |
| Radio row | ring + dot in `accent-strong` |
| Badges | Active (filled), custom (outline `accent-text`), due count (pill) |
| Progress bar | 4–6px, `surface-2` track, `accent-strong` fill |
| Letter pad | 6-column grid of the user's display letters (A–W + Z), backspace, primary action; physical keyboard also works |
| Pair cell | mono pair + word (ellipsis), doubles dimmed and disabled, selected = `accent-strong` outline |
| Flashcard / trainer card | big mono target, tap anywhere to reveal |
| Grade bar | 4 buttons Again / Hard / Good / Easy with next interval |
| Alg field | mono textarea; live validation message (success in `accent-text`, error in `danger`) |
| Import preview | counts (new / changed / invalid or valid / invalid / empty), options, invalid rows with reasons, primary "Import N …" |
| Toast | inverted (`text` background, `bg` text), optional Undo |
| Dialog | log-out "Keep data on this device?" (default off) |
| Sync states | synced, syncing, offline, failed — cloud icon with glyph + colour |
| Empty state | dashed border, title, one line, one link |

## Screens

Prototype boards (page **Prototype**), in canvas order:

1. Login (email → 6-digit code, continue without account) · First-run setup (letter scheme, active methods, summary) · Home
2. Letter pairs — **sections layout (chosen)** · ~~matrix layout (rejected)~~ · Edit pair · Import preview (pairs) · Flashcard review · Review done
3. Learn · Notation (3x3 / big cubes) · Tutorial (M2: Lesson / Algs / Tips & tricks; Basic / Advanced parity) · Case table (3-style) · Override alg · Import preview (comm sheet)
4. Alg trainer sets (spaced repetition / drill + filters) · Alg trainer case · Scrambler · MBLD
5. Settings · About & licenses · Components
6. Desktop Home · Desktop Letter pairs

## Accessibility rules

- Real `<button>`, `<a href>`, `<input>` + `<label>`; `aria-label` on icon-only buttons; decorative SVG `aria-hidden`.
- Visible focus ring: 2px `accent-strong` outline, 2px offset.
- `prefers-reduced-motion`: no slide/flip animations, instant state changes.
- Colour is never the only signal (grades have labels, errors have text).

## Tailwind theme

Tailwind v4, CSS-first. Theme switching by a `data-theme` attribute on `<html>` (`dark`, `light`; "Auto" follows `prefers-color-scheme`).

```css
@import "tailwindcss";

@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

:root, [data-theme="light"] {
  --bg: #F4F6F9; --surface: #FFFFFF; --surface-2: #E9EDF2; --border: #D3DAE3;
  --text: #12161C; --muted: #566173;
  --accent: #99F6E4; --on-accent: #12161C; --accent-strong: #14B8A6; --accent-text: #115E59;
  --again: #F2836B; --hard: #F6A35B; --good: #F5DC5A; --easy: #5FD39A;
  --danger: #B3261E; --info: #1D5FA8;
}
[data-theme="dark"] {
  --bg: #0E1116; --surface: #171B22; --surface-2: #1F2530; --border: #2A313D;
  --text: #E8ECF2; --muted: #9AA4B2;
  --accent: #99F6E4; --on-accent: #0E1116; --accent-strong: #99F6E4; --accent-text: #99F6E4;
  --again: #F2836B; --hard: #F6A35B; --good: #F5DC5A; --easy: #5FD39A;
  --danger: #F2836B; --info: #7CC4FF;
}

@theme inline {
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-surface-2: var(--surface-2);
  --color-border: var(--border);
  --color-text: var(--text);
  --color-muted: var(--muted);
  --color-accent: var(--accent);
  --color-on-accent: var(--on-accent);
  --color-accent-strong: var(--accent-strong);
  --color-accent-text: var(--accent-text);
  --color-again: var(--again);
  --color-hard: var(--hard);
  --color-good: var(--good);
  --color-easy: var(--easy);
  --color-danger: var(--danger);
  --color-info: var(--info);
  --color-on-grade: #0E1116;

  --font-sans: "Inter", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;

  --radius-chip: 10px;
  --radius-button: 14px;
  --radius-card: 16px;
  --radius-hero: 24px;

  --breakpoint-sm: 360px;
  --breakpoint-md: 768px;
  --breakpoint-lg: 1280px;
}
```

Usage: `bg-surface border border-border rounded-card`, `bg-accent text-on-accent`, `text-accent-text`, `bg-good text-on-grade`, `font-mono`.

## Not covered by the prototype (moved to #1)

- App icon (#61): the large icons (192, 512, maskable, apple-touch) use the owner's illustration as is — a learner peeking under a blindfold at a cube — from `scripts/assets/logo-source.jpg`, the one exception to "one accent, no decoration". 192/512 are cut out on transparent; maskable and apple-touch sit on white, the maskable inside the 40% safe circle. The favicon, the sidebar logo and the monochrome icon use the "masked grid" mark (`src/shell/logo-mark.json`): `accent` tile, `on-accent` ink. `npm run icons` regenerates them all.
- "New version — Reload" toast (uses the Toast component).
- PNG screenshots: export from the prototype (Share › Export › PNG, both pages) into `docs/design/` when needed; until then the approved artifact version above is the reference.
