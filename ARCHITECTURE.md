# Architecture

```
Ad Spec + Surface Profile
        ↓
Constraint Resolver
        ↓
Resolved Layout
        ↓
DOM Renderer
```

## 1. Spec Definition

`src/spec.ts` defines the ad **once** with `defineAd()`. An ad is a list of typed
elements — each with an `id`, a `type` (`text` | `image` | `button`), a `role`
(`primary` | `hero` | `action` | `branding` | `secondary`), a `priority` (lower number =
more important), and content (`text` or `src`/`alt`). The spec says what the ad contains,
never where anything goes. `defineAd()` validates the spec (unique ids, supported
types/roles, positive priorities) and its `const` generic turns the element ids into a
literal union type.

## 2. Surface Profiles

`src/surfaces.ts` provides **constraints, not hardcoded layouts**: width, height,
safe-area insets, and optional minimums (`minTapTarget` on touch surfaces, `minTextSize`
for far viewing). No element coordinates live here, which is why a new surface works
without touching any other file. Four profiles ship with the demo (Mobile Portrait,
Mobile Landscape, Broadcast Lower Third, Square Kiosk) plus a Compact Banner that exists
to demonstrate degradation.

## 3. Constraint Resolver

`src/resolver.ts` — `resolveLayout(spec, surface)` — is a **priority-ordered greedy
algorithm**, identical for every surface:

1. Compute the usable area (surface minus safe-area insets) and derive orientation from
   its aspect ratio.
2. Sort elements by priority, then give each a preferred size as a fraction of the
   usable area, lifted to its hard minimums (tap target, min text size, min image size).
3. Place: on wide surfaces the hero image takes a lead column and the rest stack beside
   it; otherwise everything forms one centered, top-to-bottom stack with a small gap.
4. Fit: if the stack overflows, shrink least-important elements first (down to their
   minimums), then drop them if it still doesn't fit.
5. Emit integer geometry clamped inside the safe area.

There are no per-surface branches and no media queries — only numeric constraints drive
the output.

## 4. Degradation

When space runs out, the resolver shrinks elements in **reverse priority order** (the
priority-3 logo first), each down to its own minimum. If the layout still doesn't fit,
it drops the lowest-priority visible element and repeats — while always keeping at least
the single most important element. Every drop is recorded in `layout.dropped` with a
human-readable `warning`; nothing disappears silently.

## 5. Resolved Layout

The resolver's output is plain data: `ResolvedLayout` carries the surface info, the
derived orientation, the usable rectangle, and one `ResolvedElement` per spec element
with final `x`, `y`, `width`, `height`, `visible`, and `fontSize` for text — plus the
`dropped` id list and `warnings`. Coordinates are absolute surface pixels, floored and
clamped so nothing is negative, overlapping, or outside the safe area.

## 6. Renderer

`src/render-dom.ts` maps a `ResolvedLayout` to a renderer-agnostic view model, and
`src/AdPreview.tsx` paints it with absolutely positioned elements. The renderer **only
displays** the resolved layout — it makes no layout decisions of its own (the CSS
transform that fits the canvas to the page is purely visual; the underlying coordinates
are the resolver's). The demo shell around the canvas is styled with Tailwind CSS and
shadcn/ui-style components (Radix primitives) — also presentation only.

## 7. Why This Architecture

Layout knowledge lives in exactly one place: the resolver. Surfaces are data, the spec is
data, and the renderer is dumb. Consequently, **a new surface can be added by defining
its constraints — a profile object with dimensions, safe area, and minimums — without
modifying the resolver, the spec, or the renderer**, and every surface benefits from the
same correctness invariants (safe-area containment, minimum sizes, ordered degradation).

```
Ad Spec + Surface Profile
        ↓
Constraint Resolver
        ↓
Resolved Layout
        ↓
DOM Renderer
```
