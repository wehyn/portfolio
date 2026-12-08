# AGENTS.md

This file provides guidance to Codex (Codex.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start dev server (defaults port 3000, use PORT=3333 npm run dev to override)
npm run build      # Production build — must pass before deploying
npx tsc --noEmit   # Type check only
```

## Architecture

Single-page Next.js 14 App Router portfolio. No routing beyond `/`. On desktop (≥1024px, motion allowed) `HorizontalStory` turns vertical scroll into a sideways story of full-screen panels; on smaller screens and with reduced motion the panels stack vertically.

**Data layer** (`data/`) is the only place to edit content:
- `data/site.ts` — name, bio, email, GitHub, LinkedIn
- `data/projects.ts` — projects in display order; `kind`, `highlight` and `previewLabel` feed the Work index and browser frame
- `data/skills.ts` — skill categories rendered in order
- `data/certifications.ts` — certificates rendered in order

**Sections**: Hero → Work (`components/work/WorkIndex`) → Skills → Certifications → Contact.

**Work index**: a hairline list of project names. With a mouse on desktop, a `BrowserFrame` preview follows the pointer and wipes between screenshots. Clicking opens `ProjectDetail`, a full-screen overlay (portal) where the preview flies into place; `←`/`→` step projects and `Esc` closes. On touch and small screens rows show thumbnails and open the detail as a bottom sheet. The overlay locks page scroll (`portfolio:lock` pauses Lenis).

**Font stack**: DM Sans (`--font-dm-sans`, `font-sans` / `font-display`) for headings and body, IBM Plex Mono (`--font-mono`, `font-mono`) for labels and tags. Labels are at least 11px.

**Color tokens** (`tailwind.config.ts`): `background`, `surface`, `surface-elevated`, `border`, `border-bright`, `accent` (#ff8c17), `accent-dim`, `success`, `text-primary`, `text-secondary`, `text-muted` (#6b6b6b). Use these tokens — no raw hex in components.

**Atmosphere** (`app/globals.css`): fine grain over the page (`body::after`), warm glows behind Hero and Contact (`.glow-hero`, `.glow-contact`).

**"Let's talk"** (`LetsTalkButton`): liquid-glass pill with SVG refraction (Chromium; frosted fallback elsewhere, solid with reduced transparency), pointer light, sheen and a squash on press.

**Pointer effects** (`InteractionEffects`, one listener and one rAF loop that stops when idle; mouse/trackpad on desktop only, off with reduced motion): trailing orange light, magnetic pull on `[data-magnetic]` (`="strong"` for Let's talk), tilt on `[data-tilt]` (hero portrait), row light on `.row-light`. It also handles `[data-fill]` (primary button fills from the entry point) and `[data-press]` (squash on press) for all pointers.

**Parallax**: elements marked `[data-parallax]` drift slightly with the sideways scroll (set in `HorizontalStory`).

**Animation**: CSS keyframes and transitions for entrances and reveals (`data-reveal` + `RevealObserver`), ease `cubic-bezier(0.25, 0.46, 0.45, 0.94)`. Every effect respects `prefers-reduced-motion`.
