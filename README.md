# Adaptive Layout Engine

## 🚀 Live Demo

### 🔗 **[https://flam-vert-omega.vercel.app/](https://flam-vert-omega.vercel.app/)**

## Overview

One declarative ad specification is resolved into different layouts based on surface
constraints. The ad spec describes **what** the ad contains — headline, product image,
price, CTA, and branding/logo — never **where** anything goes. A generic TypeScript
constraint resolver reads a surface profile (dimensions, safe area, minimum tap target,
minimum text size) and computes the position and size of every element. The UI only
paints what the resolver returns: no CSS breakpoints, no per-surface markup.

## Features

- **TypeScript typed ad specifications** — `defineAd()` validates the spec at runtime and
  preserves literal element ids as a union type.
- **Constraint-based resolution** — one generic `resolveLayout(adSpec, surface)`
  algorithm driven purely by numeric constraints, used identically for every surface.
- **Priority-based degradation** — lower-priority elements shrink first, then drop; the
  priority-3 branding/logo is always the first candidate to disappear.
- **Four surface profiles** — Mobile Portrait, Mobile Landscape, Broadcast Lower Third,
  and Square Kiosk (plus a small Compact Banner demo surface that makes degradation
  visible).
- **React demo** — live preview plus a resolver telemetry panel; switching surfaces
  re-runs the resolver and re-paints. The shell UI is built with Tailwind CSS and
  shadcn/ui-style components (Radix primitives, lucide icons).

## Setup

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
```

Optional sanity check of the resolver invariants (safe-area containment, tap targets,
minimum text size, no overlap, degradation order):

```bash
npm run verify
```

## Demo

1. Start the application with `npm run dev` and open the printed local URL.
2. Select a surface: Mobile Portrait, Mobile Landscape, Broadcast Lower Third, Square
   Kiosk (or Compact Banner to see degradation).
3. Observe the **same ad spec** being resolved into a different layout each time: a hero
   lead column on wide surfaces, a single vertical stack on portrait/square surfaces,
   larger type on the far-viewed broadcast strip, and the logo dropping on the Compact
   Banner.
4. Positions and sizes are determined by the TypeScript resolver, **not by CSS
   breakpoints** — the stylesheet contains no layout media queries (only a
   `prefers-reduced-motion` accessibility rule), and the renderer simply paints the
   resolved boxes.

**Live Demo:** [https://flam-vert-omega.vercel.app/](https://flam-vert-omega.vercel.app/)

## Architecture

```
Ad Spec
→ Surface Profile
→ Constraint Resolver
→ Resolved Layout
→ DOM Renderer
```

- `src/spec.ts` — the single ad specification (`defineAd`, element model).
- `src/surfaces.ts` — surface profiles: pure constraint data, no coordinates.
- `src/resolver.ts` — `resolveLayout()`: the generic constraint resolver.
- `src/render-dom.ts` — converts a resolved layout into a renderer-agnostic view model.
- `src/App.tsx` / `src/AdPreview.tsx` / `src/ResolutionPanel.tsx` — demo shell, generic
  renderer, and telemetry panel.
- `src/components/ui/*` + `src/lib/utils.ts` — shadcn/ui-style primitives (badge, card,
  alert, separator, toggle-group, tooltip) used by the demo shell; presentation only.

## Layout Algorithm

`resolveLayout(spec, surface)` is a priority-ordered greedy algorithm:

1. **Usable area calculation** — surface width/height minus the safe-area insets. All
   placement happens inside this rectangle.
2. **Priority ordering** — elements are sorted by ascending priority (lower number = more
   important), so important elements are planned first and dropped last. Orientation is
   derived from the usable aspect ratio, never from the surface name.
3. **Preferred/minimum sizing** — each element gets a preferred size as a fraction of the
   usable area by role (hero 42% of height, headline 16%, price 9%, CTA 11% high × 70%
   wide, logo square), then lifted to hard minimums: `minTapTarget` on both axes for
   buttons on touch surfaces, `minTextSize` × line-height for text on far-viewed
   surfaces, and proportional minimums for images.
4. **Placement** — on landscape surfaces with enough width, the hero image takes a lead
   column (~45% of usable width, clamped) and the remaining elements flow through a
   vertical stack in the other column; otherwise everything uses one vertical stack.
   Within a stack, elements are placed top-to-bottom, horizontally centered, with a gap
   of ~2% of the usable height (min 4px). Sequential y-positions make overlap impossible
   by construction.
5. **Constraint checking** — the stack's total height (including gaps) is compared
   against the usable height after sizing, and each element is checked against its own
   minimums (tap target, minimum text size, minimum image size).
6. **Degradation of lower-priority elements** — if the stack overflows, elements are
   shrunk least-important-first, each down to its own minimum; if it still doesn't fit,
   the lowest-priority visible element is dropped (always keeping at least the single
   most important one) until it fits.
7. **Final bounds/overlap validation** — every emitted box is floored/rounded to integer
   geometry and clamped inside the safe area, so resolved elements never have negative
   width/height, never overlap, and never leave the safe area. Dropped or clamped
   elements are reported in `dropped` / `warnings` instead of being silently clipped.

## TypeScript Design

- **Typed element definitions** — `AdElement` carries `id`, `type`
  (`"text" | "image" | "button"`), `role`, `priority`, and optional `text`/`src`/`alt`.
- **Typed surface profiles** — `SurfaceProfile` types dimensions, safe-area insets, and
  optional `minTapTarget`, `viewingDistance`, and `minTextSize`; the `SURFACES` map is
  checked with `satisfies`.
- **Typed resolved layout** — `ResolvedElement<Id>` carries `x`, `y`, `width`, `height`,
  `visible`, and optional `fontSize`; `ResolvedLayout<Id>` adds surface info, derived
  orientation, the usable rectangle, `dropped` ids, and `warnings`.
- **Typed resolver input/output** —
  `resolveLayout<Id>(spec: AdSpec<Id>, surface: SurfaceProfile): ResolvedLayout<Id>`.
  `defineAd()` uses a `const` generic, so the spec's element ids become a literal union
  that flows into the layout — `dropped` and every element `id` are type-checked against
  the actual ad.
- **How TypeScript helps** — unknown roles/types and malformed profiles are compile-time
  errors, and both `defineAd()` and `resolveLayout()` re-validate at runtime (duplicate
  ids, non-positive priorities, non-positive dimensions, safe areas that consume the
  whole surface) with descriptive errors.

## Surface Adaptation

The resolver never branches on a surface name — there is no `if (surface === "mobile")`.
A surface is just numbers: width, height, safe-area insets, and optional minimums. The
same algorithm reacts to those numbers: wide usable areas trigger the hero lead column,
narrow/tall ones a single stack, far-viewed surfaces force text up to `minTextSize`,
touch surfaces force the CTA up to `minTapTarget`, and cramped surfaces force
shrink-then-drop degradation. Adding a new surface means adding a new profile object —
no resolver or renderer changes.

## Limitations

- **Fixed element type set** — only `text`, `image`, and `button` elements are supported.
- **No text-measurement-aware wrapping** — boxes are sized from fractions of the usable
  area, not from measured glyphs; the demo fits copy into its resolved box on a single
  line rather than flowing multi-line text.
- **No persistent layout history** — each surface switch re-resolves from scratch;
  nothing is cached or remembered.
- **Simplified constraint solver** — a greedy vertical stack (plus an optional hero lead
  column on wide surfaces), not a general-purpose constraint solver; richer horizontal
  arrangements are not modeled.

## AI Disclosure

AI tools used: Cline and ChatGPT. They were used for implementation assistance, code
review, debugging, and documentation. The final implementation was reviewed and tested as
part of the submission.

## Time Spent

Time spent: approximately 12 hours.
