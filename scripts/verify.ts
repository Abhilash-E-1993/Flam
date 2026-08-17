/**
 * verify.ts — automated sanity checks for the layout engine.
 * Run with: npm run verify
 */

import { exampleAd } from "../src/spec";
import { SURFACES, type SurfaceProfile } from "../src/surfaces";
import { resolveLayout, type ResolvedElement } from "../src/resolver";

let failures = 0;

function check(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  ok: ${message}`);
  } else {
    failures += 1;
    console.error(`  FAIL: ${message}`);
  }
}

function overlaps(a: ResolvedElement, b: ResolvedElement): boolean {
  return (
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
  );
}

console.log("== Standard surfaces ==");
for (const [key, surface] of Object.entries(SURFACES) as Array<[string, SurfaceProfile]>) {
  console.log(`\n[${key}] ${surface.name} ${surface.width}x${surface.height}`);
  const layout = resolveLayout(exampleAd, surface);
  const visible = layout.elements.filter((el) => el.visible);

  check(layout.elements.length === exampleAd.elements.length, `${key}: every spec element is resolved`);
  if (key !== "compactBanner") {
    check(layout.dropped.length === 0, `${key}: nothing dropped on a standard surface`);
  }

  for (const el of visible) {
    check(
      el.x >= surface.safeArea.left &&
        el.y >= surface.safeArea.top &&
        el.x + el.width <= surface.width - surface.safeArea.right &&
        el.y + el.height <= surface.height - surface.safeArea.bottom,
      `${key}: "${el.id}" stays inside the safe area (${el.x},${el.y} ${el.width}x${el.height})`,
    );
    check(el.width > 0 && el.height > 0, `${key}: "${el.id}" has a positive size`);
    if (el.type === "button" && surface.minTapTarget !== undefined) {
      check(
        el.width >= surface.minTapTarget && el.height >= surface.minTapTarget,
        `${key}: "${el.id}" meets minTapTarget ${surface.minTapTarget}`,
      );
    }
    if (el.type === "text" && surface.viewingDistance === "far" && surface.minTextSize) {
      check(
        (el.fontSize ?? 0) >= surface.minTextSize,
        `${key}: "${el.id}" meets minTextSize ${surface.minTextSize} (fontSize ${el.fontSize})`,
      );
    }
  }

  for (let i = 0; i < visible.length; i++) {
    for (let j = i + 1; j < visible.length; j++) {
      check(!overlaps(visible[i], visible[j]), `${key}: "${visible[i].id}" does not overlap "${visible[j].id}"`);
    }
  }
}

console.log("\n== Demo degradation surface (compact banner) ==");
const bannerLayout = resolveLayout(exampleAd, SURFACES.compactBanner);
check(
  bannerLayout.dropped.length === 1 && bannerLayout.dropped[0] === "logo",
  "compact banner drops exactly the lowest-priority element (logo, priority 3)",
);
check(
  bannerLayout.elements.filter((el) => el.visible).length === exampleAd.elements.length - 1,
  "compact banner keeps every priority-1/2 element visible",
);

console.log("\n== Priority degradation ==");
// A cramped (but valid) square touch surface: even after every element is
// shrunk to its minimum, the stack is a few px too tall, so the
// lowest-priority element (logo, priority 3) must be dropped first.
const cramped: SurfaceProfile = {
  name: "Cramped Test",
  width: 120,
  height: 120,
  safeArea: { top: 4, right: 4, bottom: 4, left: 4 },
  minTapTarget: 44,
  viewingDistance: "near",
};
const crampedLayout = resolveLayout(exampleAd, cramped);
check(crampedLayout.dropped.includes("logo"), "cramped surface drops the lowest-priority element (logo) first");
check(
  crampedLayout.dropped.every((id) => id !== "headline" && id !== "cta"),
  "headline and CTA are never dropped before lower-priority elements",
);
const crampedCta = crampedLayout.elements.find((el) => el.id === "cta");
check(
  crampedCta !== undefined && crampedCta.visible && crampedCta.height >= cramped.minTapTarget!,
  "CTA stays visible and tappable on the cramped surface",
);
const crampedHeadline = crampedLayout.elements.find((el) => el.id === "headline");
check(
  crampedHeadline !== undefined && crampedHeadline.visible && (crampedHeadline.fontSize ?? 0) >= 12,
  "headline stays visible and legible on the cramped surface",
);
for (const el of crampedLayout.elements.filter((e) => e.visible)) {
  check(
    el.x >= cramped.safeArea.left &&
      el.y >= cramped.safeArea.top &&
      el.x + el.width <= cramped.width - cramped.safeArea.right &&
      el.y + el.height <= cramped.height - cramped.safeArea.bottom,
    `cramped: "${el.id}" stays inside the safe area`,
  );
}
const crampedVisible = crampedLayout.elements.filter((e) => e.visible);
for (let i = 0; i < crampedVisible.length; i++) {
  for (let j = i + 1; j < crampedVisible.length; j++) {
    check(!overlaps(crampedVisible[i], crampedVisible[j]), `cramped: no overlap between "${crampedVisible[i].id}" and "${crampedVisible[j].id}"`);
  }
}

console.log("\n== Validation ==");
let threw = false;
try {
  resolveLayout(exampleAd, { ...SURFACES.mobilePortrait, width: 0 });
} catch {
  threw = true;
}
check(threw, "zero width surface throws a clear error");

threw = false;
try {
  resolveLayout(exampleAd, {
    ...SURFACES.mobilePortrait,
    safeArea: { top: 0, right: 200, bottom: 0, left: 200 },
  });
} catch {
  threw = true;
}
check(threw, "safe area consuming the whole surface throws a clear error");

if (failures > 0) {
  throw new Error(`${failures} verification check(s) failed.`);
}
console.log("\nAll verification checks passed.");
