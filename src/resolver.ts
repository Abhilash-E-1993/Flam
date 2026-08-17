/**
 * resolver.ts — the constraint resolver (the core of the engine).
 *
 * ONE generic, priority-ordered greedy placement algorithm is used for every
 * surface. It reacts only to numeric constraints (usable area, aspect ratio,
 * minimum tap/text sizes); there are intentionally no per-surface branches,
 * so a brand-new surface profile works without touching this file.
 */

import type { AdElement, AdSpec, Role } from "./spec";
import type { SurfaceProfile } from "./surfaces";

export interface ResolvedElement<Id extends string = string> {
  id: Id;
  type: AdElement["type"];
  role: Role;
  priority: number;
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  fontSize?: number;
  text?: string;
  src?: string;
  alt?: string;
}

export interface ResolvedLayout<Id extends string = string> {
  surface: { name: string; width: number; height: number };
  /** Derived from the usable width/height ratio — never from a surface name. */
  orientation: "portrait" | "landscape" | "square";
  /** The safe-area rectangle everything was placed inside. */
  usable: { x: number; y: number; width: number; height: number };
  elements: ResolvedElement<Id>[];
  dropped: Id[];
  warnings: string[];
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PlanItem<Id extends string> {
  element: AdElement<Id>;
  x: number;
  y: number;
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  minFont: number;
  keepSquare: boolean;
  visible: boolean;
}

// Preferred sizes as fractions of the usable area. Fractions (not pixels) are
// what let one algorithm serve a 320px phone and a 1920px broadcast strip.
const SIZE_FRACTIONS: Record<Role, { width: number; height: number }> = {
  hero: { width: 1.0, height: 0.42 },
  primary: { width: 1.0, height: 0.16 },
  secondary: { width: 1.0, height: 0.09 },
  action: { width: 0.7, height: 0.11 },
  branding: { width: 1.0, height: 0.1 }, // branding stays square: width follows height
};

const LINE_HEIGHT = 1.25;
const DEFAULT_MIN_FONT = 12;
const DEFAULT_MIN_BUTTON = 32;

export function resolveLayout<Id extends string>(
  spec: AdSpec<Id>,
  surface: SurfaceProfile,
): ResolvedLayout<Id> {
  assertValidSurface(surface);
  assertValidSpec(spec);

  const warnings: string[] = [];
  const dropped: Id[] = [];

  // 1. Usable area = surface dimensions minus the safe-area insets.
  const usable: Rect = {
    x: surface.safeArea.left,
    y: surface.safeArea.top,
    width: surface.width - surface.safeArea.left - surface.safeArea.right,
    height: surface.height - surface.safeArea.top - surface.safeArea.bottom,
  };

  // 2. Orientation is computed from the aspect ratio, never from a name.
  const aspect = usable.width / usable.height;
  const orientation: ResolvedLayout["orientation"] =
    aspect >= 1.1 ? "landscape" : aspect <= 0.9 ? "portrait" : "square";

  // 3. Lower numeric priority = more important → placed first, dropped last.
  //    (Array.prototype.sort is stable, so equal priorities keep spec order.)
  const plans = [...spec.elements]
    .sort((a, b) => a.priority - b.priority)
    .map((el) => makePlan(el, surface, usable));

  const gap = Math.max(4, Math.round(usable.height * 0.02));

  // 4. Composition: on wide surfaces the hero image takes a lead column and
  //    everything else flows through the same vertical stack used on
  //    portrait/square surfaces — one stack engine, driven by geometry.
  const hero = plans.find((p) => p.element.role === "hero" && p.element.type === "image");
  const heroColumnWidth = hero
    ? clamp(usable.width * 0.45, hero.minWidth, usable.width * 0.6)
    : 0;
  const useHeroColumn =
    orientation === "landscape" &&
    hero !== undefined &&
    usable.width - heroColumnWidth - gap * 2 >= 100; // remaining column must stay usable

  if (useHeroColumn && hero) {
    hero.x = usable.x;
    hero.y = usable.y;
    hero.width = heroColumnWidth;
    hero.height = usable.height;
    const rest: Rect = {
      x: usable.x + heroColumnWidth + gap * 2,
      y: usable.y,
      width: usable.width - heroColumnWidth - gap * 2,
      height: usable.height,
    };
    stackFitAndPlace(plans.filter((p) => p !== hero), rest, gap, dropped, warnings);
  } else {
    stackFitAndPlace(plans, usable, gap, dropped, warnings);
  }

  return {
    surface: { name: surface.name, width: surface.width, height: surface.height },
    orientation,
    usable,
    elements: plans.map((p) => finalize(p, usable)),
    dropped,
    warnings,
  };
}

/** Preferred size from type/role fractions, lifted to satisfy hard minimums. */
function makePlan<Id extends string>(
  el: AdElement<Id>,
  surface: SurfaceProfile,
  usable: Rect,
): PlanItem<Id> {
  const fraction = SIZE_FRACTIONS[el.role];
  let width = fraction.width * usable.width;
  let height = fraction.height * usable.height;
  let minWidth: number;
  let minHeight: number;
  let minFont = 0;
  let keepSquare = false;

  if (el.type === "text") {
    // Legibility is a hard constraint: far-viewed text must meet minTextSize.
    minFont =
      surface.viewingDistance === "far"
        ? surface.minTextSize ?? DEFAULT_MIN_FONT
        : DEFAULT_MIN_FONT;
    minHeight = minFont * LINE_HEIGHT;
    minWidth = Math.min(usable.width, 160);
    height = Math.max(height, minHeight);
  } else if (el.type === "button") {
    // Touch surfaces enforce a minimum tap target on both axes.
    const tap = surface.minTapTarget ?? DEFAULT_MIN_BUTTON;
    minWidth = tap;
    minHeight = tap;
    width = Math.max(width, tap);
    height = Math.max(height, tap);
  } else if (el.role === "branding") {
    keepSquare = true; // logos shrink proportionally
    width = height;
    minHeight = usable.height * 0.05;
    minWidth = minHeight;
  } else {
    minHeight = usable.height * 0.18;
    minWidth = usable.width * 0.25;
  }

  return {
    element: el,
    x: 0,
    y: 0,
    width: Math.min(width, usable.width),
    height: Math.min(height, usable.height),
    minWidth,
    minHeight,
    minFont,
    keepSquare,
    visible: true,
  };
}

/**
 * The shared vertical-stack engine: fit by shrinking the least important
 * elements to their minimums, then dropping them if it still doesn't fit,
 * then place top-to-bottom. Used for full-area stacks and for the secondary
 * column on wide surfaces.
 */
function stackFitAndPlace<Id extends string>(
  plans: PlanItem<Id>[],
  area: Rect,
  gap: number,
  dropped: Id[],
  warnings: string[],
): void {
  for (const p of plans) p.width = Math.min(p.width, area.width);

  const totalHeight = () =>
    plans
      .filter((p) => p.visible)
      .reduce((sum, p, i) => sum + p.height + (i > 0 ? gap : 0), 0);

  // Insufficient space → first shrink the least important elements, each down
  // to its own minimum (tap target / min text size / min image size).
  let overflow = totalHeight() - area.height;
  for (const p of [...plans].sort((a, b) => b.element.priority - a.element.priority)) {
    if (overflow <= 0) break;
    const taken = Math.min(p.height - p.minHeight, Math.max(overflow, 0));
    if (taken <= 0) continue;
    p.height -= taken;
    if (p.keepSquare) p.width = Math.max(p.minWidth, p.height);
    overflow -= taken;
  }

  // Still too tall → drop the least important elements, but always keep at
  // least the single most important one.
  while (totalHeight() > area.height) {
    const visible = plans.filter((p) => p.visible);
    if (visible.length <= 1) {
      const last = visible[0];
      if (last) {
        last.height = Math.min(last.height, area.height);
        warnings.push(
          `Surface is too small for "${last.element.id}" even at its minimum size; clamped to fit.`,
        );
      }
      break;
    }
    const victim = visible.reduce((a, b) => (b.element.priority >= a.element.priority ? b : a));
    victim.visible = false;
    dropped.push(victim.element.id);
    warnings.push(
      `Dropped "${victim.element.id}" (priority ${victim.element.priority}) — not enough vertical space.`,
    );
  }

  // Place top-to-bottom, horizontally centered. Sequential y positions make
  // overlap impossible by construction.
  let y = area.y;
  for (const p of plans) {
    if (!p.visible) continue;
    p.x = area.x + (area.width - p.width) / 2;
    p.y = y;
    y += p.height + gap;
  }
}

/** Emit the public resolved element, defensively clamped inside the safe area. */
function finalize<Id extends string>(p: PlanItem<Id>, usable: Rect): ResolvedElement<Id> {
  const base = {
    id: p.element.id,
    type: p.element.type,
    role: p.element.role,
    priority: p.element.priority,
    text: p.element.text,
    src: p.element.src,
    alt: p.element.alt,
  };
  if (!p.visible) {
    return { ...base, x: 0, y: 0, width: 0, height: 0, visible: false };
  }

  // Rounding then clamping guarantees integer geometry fully inside the safe
  // area, regardless of floating-point accumulation during placement.
  const width = Math.min(Math.floor(p.width), usable.width);
  const height = Math.min(Math.floor(p.height), usable.height);
  const x = clamp(Math.round(p.x), usable.x, usable.x + usable.width - width);
  const y = clamp(Math.round(p.y), usable.y, usable.y + usable.height - height);

  const fontSize =
    p.element.type === "text"
      ? Math.floor(Math.max(p.minFont, Math.min(height / LINE_HEIGHT, height * 0.6)))
      : undefined;

  return { ...base, x, y, width, height, fontSize, visible: true };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function assertValidSurface(surface: SurfaceProfile): void {
  const fail = (msg: string): never => {
    throw new Error(`Invalid surface "${surface.name}": ${msg}`);
  };
  if (
    !Number.isFinite(surface.width) ||
    !Number.isFinite(surface.height) ||
    surface.width <= 0 ||
    surface.height <= 0
  ) {
    fail(
      `width and height must be positive finite numbers (got ${surface.width}x${surface.height}).`,
    );
  }
  const { top, right, bottom, left } = surface.safeArea;
  if ([top, right, bottom, left].some((v) => !Number.isFinite(v) || v < 0)) {
    fail(
      `safeArea must contain non-negative finite numbers (got ${JSON.stringify(surface.safeArea)}).`,
    );
  }
  if (surface.width - left - right <= 0 || surface.height - top - bottom <= 0) {
    fail(`safeArea consumes the entire ${surface.width}x${surface.height} surface.`);
  }
  if (
    surface.minTapTarget !== undefined &&
    (!Number.isFinite(surface.minTapTarget) || surface.minTapTarget < 0)
  ) {
    fail(`minTapTarget must be a non-negative finite number (got ${surface.minTapTarget}).`);
  }
  if (
    surface.minTextSize !== undefined &&
    (!Number.isFinite(surface.minTextSize) || surface.minTextSize <= 0)
  ) {
    fail(`minTextSize must be a positive finite number (got ${surface.minTextSize}).`);
  }
}

function assertValidSpec(spec: AdSpec): void {
  if (!Array.isArray(spec.elements) || spec.elements.length === 0) {
    throw new Error("Invalid ad spec: at least one element is required.");
  }
  const seen = new Set<string>();
  for (const el of spec.elements) {
    if (!el.id) throw new Error("Invalid ad spec: every element needs a non-empty id.");
    if (seen.has(el.id)) {
      throw new Error(`Invalid ad spec: duplicate element id "${el.id}".`);
    }
    seen.add(el.id);
    if (!Number.isFinite(el.priority) || el.priority <= 0) {
      throw new Error(
        `Invalid ad spec: element "${el.id}" has invalid priority ${el.priority} (expected a positive number).`,
      );
    }
  }
}
