/**
 * spec.ts — the declarative ad specification.
 *
 * An ad spec describes WHAT the ad contains (elements, roles, priorities),
 * never WHERE anything goes. Surface-specific geometry is the resolver's job,
 * so this spec is defined exactly once and reused for every surface.
 */

export const ELEMENT_TYPES = ["text", "image", "button"] as const;
export type ElementType = (typeof ELEMENT_TYPES)[number];

export const ROLES = ["primary", "hero", "action", "branding", "secondary"] as const;
export type Role = (typeof ROLES)[number];

export interface AdElement<Id extends string = string> {
  readonly id: Id;
  readonly type: ElementType;
  readonly role: Role;
  /** Lower number = more important: placed first, shrunk/dropped last. */
  readonly priority: number;
  /** Copy for text/button elements. */
  readonly text?: string;
  /** Asset URL for image elements. */
  readonly src?: string;
  readonly alt?: string;
}

export interface AdSpec<Id extends string = string> {
  readonly elements: readonly AdElement<Id>[];
}

/**
 * Define an ad spec once. The `const` generic preserves literal element ids,
 * so resolved layouts are typed per ad (e.g. "headline" | "cta" | ...).
 */
export function defineAd<const E extends readonly AdElement[]>(
  spec: { elements: E },
): AdSpec<E[number]["id"]> & { readonly elements: E } {
  if (!Array.isArray(spec.elements) || spec.elements.length === 0) {
    throw new Error("defineAd: at least one element is required.");
  }
  const seen = new Set<string>();
  for (const el of spec.elements) {
    if (!el.id) throw new Error("defineAd: every element needs a non-empty id.");
    if (seen.has(el.id)) throw new Error(`defineAd: duplicate element id "${el.id}".`);
    seen.add(el.id);
    if (!ELEMENT_TYPES.includes(el.type)) {
      throw new Error(`defineAd: element "${el.id}" has unsupported type "${el.type}".`);
    }
    if (!ROLES.includes(el.role)) {
      throw new Error(`defineAd: element "${el.id}" has unsupported role "${el.role}".`);
    }
    if (!Number.isFinite(el.priority) || el.priority <= 0) {
      throw new Error(`defineAd: element "${el.id}" needs a positive priority (got ${el.priority}).`);
    }
  }
  return spec;
}

/** The one realistic example ad: headline, product image, price, CTA, logo. */
export const exampleAd = defineAd({
  elements: [
    { id: "headline", type: "text", role: "primary", priority: 1, text: "Aurora — Run Further" },
    {
      id: "product-image",
      type: "image",
      role: "hero",
      priority: 1,
      src: "/product.svg",
      alt: "Aurora running shoe",
    },
    { id: "price", type: "text", role: "secondary", priority: 2, text: "$129" },
    { id: "cta", type: "button", role: "action", priority: 2, text: "Shop Now" },
    {
      id: "logo",
      type: "image",
      role: "branding",
      priority: 3,
      src: "/logo.svg",
      alt: "Aurora logo",
    },
  ],
});

export type ExampleAdId = (typeof exampleAd)["elements"][number]["id"];
