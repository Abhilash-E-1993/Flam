/**
 * surfaces.ts — surface profiles.
 *
 * A surface describes CONSTRAINTS (dimensions, safe area, minimums), never
 * layouts. No element coordinates live here; the resolver derives placement
 * from these numbers alone, which is why new surfaces need no resolver changes.
 */

export interface SafeArea {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type ViewingDistance = "near" | "far";

export interface SurfaceProfile {
  name: string;
  width: number;
  height: number;
  /** Insets (px) from each edge that all content must stay inside. */
  safeArea: SafeArea;
  /** Minimum interactive control size (px) — present on touch surfaces. */
  minTapTarget?: number;
  viewingDistance?: ViewingDistance;
  /** Minimum legible font size (px) — required when viewed from far away. */
  minTextSize?: number;
  touchOnly?: boolean;
  /** Optional UI hint shown by the demo shell — never read by the resolver. */
  note?: string;
}

export const SURFACES = {
  mobilePortrait: {
    name: "Mobile Portrait",
    width: 320,
    height: 480,
    safeArea: { top: 24, right: 16, bottom: 24, left: 16 },
    minTapTarget: 44,
    viewingDistance: "near",
  },
  mobileLandscape: {
    name: "Mobile Landscape",
    width: 480,
    height: 320,
    safeArea: { top: 16, right: 16, bottom: 16, left: 16 },
    minTapTarget: 44,
    viewingDistance: "near",
  },
  broadcastLowerThird: {
    name: "Broadcast Lower Third",
    width: 1920,
    height: 250,
    safeArea: { top: 24, right: 64, bottom: 24, left: 64 },
    viewingDistance: "far",
    minTextSize: 32,
  },
  squareKiosk: {
    name: "Square Kiosk",
    width: 1080,
    height: 1080,
    safeArea: { top: 40, right: 40, bottom: 40, left: 40 },
    minTapTarget: 60,
    touchOnly: true,
    viewingDistance: "near",
  },
  /**
   * Intentionally space-constrained demo surface: even after every element is
   * shrunk to its minimum, the strip is a few px too short, so the resolver
   * drops the lowest-priority element (logo, priority 3). Pure constraint
   * data — the generic resolver produces the degradation, not a special case.
   */
  compactBanner: {
    name: "Compact Banner",
    width: 480,
    height: 100,
    safeArea: { top: 8, right: 16, bottom: 8, left: 16 },
    minTapTarget: 44,
    viewingDistance: "near",
    note: "Degradation demo — not enough space for the priority-3 logo.",
  },
} as const satisfies Record<string, SurfaceProfile>;

export type SurfaceKey = keyof typeof SURFACES;
