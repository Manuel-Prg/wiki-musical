---
name: Wiki Musical
description: Fresh minimalist light-first music composition and practice studio with botanical teal accent and workflow-grouped navigation.
colors:
  studio-teal: "#0d8a72"
  studio-teal-hover: "#0a735f"
  studio-teal-dark: "#2dd4bf"
  studio-paper: "#f7f7f5"
  studio-rail: "#eff0ec"
  surface-white: "#ffffff"
  surface-control: "#f2f3f0"
  surface-control-hover: "#e7e9e4"
  ink-primary: "#14191f"
  ink-muted: "#5a6470"
  graphite-bg: "#111317"
  graphite-rail: "#15181e"
  graphite-surface: "#181c23"
  graphite-ink: "#f1f4f8"
  semantic-success: "#15803d"
  semantic-danger: "#dc2626"
  semantic-info: "#0284c7"
typography:
  headline:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.06em"
rounded:
  sm: "6px"
  md: "10px"
  lg: "14px"
spacing:
  sidebar: "244px"
  topbar: "56px"
  content-pad: "24px"
  section-gap: "32px"
components:
  button-primary:
    backgroundColor: "{colors.studio-teal}"
    textColor: "{colors.surface-white}"
    rounded: "{rounded.md}"
    padding: "9px 16px"
  button-primary-hover:
    backgroundColor: "{colors.studio-teal-hover}"
  button-secondary:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "9px 15px"
  card-surface:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "18px"
---

## Overview

Wiki Musical uses a calm, high-clarity **Operate** design system built around a light-first studio-paper palette (`#f7f7f5` canvas, `#ffffff` working surfaces, `#eff0ec` left navigation rail) and a single crisp botanical-teal accent (`#0d8a72`), with a neutral graphite dark mode (`#111317` / `#2dd4bf`) one click away.

## Colors

- **Primary accent:** `--a` (`#0d8a72` light / `#2dd4bf` dark) with `--a-fg` (`#ffffff` light / `#071916` dark) and `--a-soft` tint for subtle active states and icon containers.
- **Neutral layers:** Three clear surface levels — canvas (`--bg`), navigation rail (`--rail`), and crisp working surface (`--p`) — separated by hairline borders (`--brd`).
- **Semantic states:** Reserved strictly for live musical feedback: `--g` (in-tune / playing), `--r` (recording / sharp / destructive), `--b` (next-up / flat / info).

## Typography

- Single workhorse sans-serif family (`Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif`) across navigation, headings, buttons, and body text.
- Fixed `rem` scale with tight ratios (`1.75rem` page title, `1.125rem` section heading, `0.9375rem` item title, `0.875rem` body, `0.75rem` uppercase group labels).
- `font-variant-numeric: tabular-nums` applied to BPM, frequency, cents, and time-signature readouts.

## Layout

- **Persistent App Shell:** `244px` fixed left sidebar (`--sidebar-w`) grouped by workflow (*Componer*, *Practicar*, *En Vivo*) with a discreet attribution/support footer; collapses into a slide-over drawer below `960px`.
- **Minimal Top Utility Bar (`56px`):** Displays the active section title on the left and quiet segmented controls (Tuner, `Do Re / C D`, `ES / EN`, Theme) on the right.
- **Asymmetric Home Hub:** Concise opening header with two direct primary CTAs, followed by two featured composition workspaces, a compact 3-column hairline-divided practice block, and a slim 2-item live-tools strip.
- **Module Bottom Player Bars:** Fixed to `left: var(--sidebar-w)` on desktop and `left: 0` on mobile so playback controls never overlap navigation.

## Elevation & Depth

- Elevation is declared once via crisp `1px` hairline borders (`--brd` / `--brd-strong`).
- Subtle shadows (`--shadow`) are reserved for active segmented pills/nav items, and soft deeper elevation (`--shadow-lg`) strictly for floating modals and mobile drawers.

## Shapes

- Controls use `6px`–`8px` radius (`--radius-sm`), interactive strips use `10px` (`--radius-md`), and primary cards/modals use `14px` (`--radius-lg`).
- Icons are uniform `1.75px`-stroke inline SVGs with rounded linecaps — no emojis standing in for UI icons.

## Components

- **Sidebar Navigation (`.tab-btn`):** Clear active state (`--p` surface + hairline border + `--a` icon color) and subtle hover fill (`--p2`).
- **Segmented Controls (`.seg-group` / `.seg-btn`):** Compact toggles for notation and language in the top bar.
- **Buttons (`.b`, `.home-cta-primary`, `.home-cta-secondary`):** Consistent hover, focus-visible ring (`--focus-ring`), and active state contrast in both themes.

## Do's and Don'ts

- **Do** group new modules under an existing workflow category in the sidebar rather than adding top-bar tabs.
- **Do** use `var(--a-fg)` whenever placing text on a `var(--a)` background so light and dark modes maintain ≥4.5:1 contrast.
- **Don't** introduce emoji icons, uniform 6-card grids, or decorative multi-color badges in navigation chrome.
