/**
 * render-dom.ts — minimal renderer abstraction (foundation for Prompt 2).
 *
 * Converts a resolved layout into a plain view model that any DOM renderer
 * (React, or anything else) can paint directly. No layout decisions happen
 * here — the resolver already made them.
 */

import type { Role } from "./spec";
import type { ResolvedLayout } from "./resolver";

export interface RenderableElement<Id extends string = string> {
  id: Id;
  type: "text" | "image" | "button";
  role: Role;
  style: {
    left: number;
    top: number;
    width: number;
    height: number;
    fontSize?: number;
  };
  text?: string;
  src?: string;
  alt?: string;
}

export interface RenderableScene<Id extends string = string> {
  width: number;
  height: number;
  orientation: ResolvedLayout["orientation"];
  elements: RenderableElement<Id>[];
}

export function toRenderable<Id extends string>(layout: ResolvedLayout<Id>): RenderableScene<Id> {
  return {
    width: layout.surface.width,
    height: layout.surface.height,
    orientation: layout.orientation,
    elements: layout.elements
      .filter((el) => el.visible)
      .map((el) => ({
        id: el.id,
        type: el.type,
        role: el.role,
        style: {
          left: el.x,
          top: el.y,
          width: el.width,
          height: el.height,
          ...(el.fontSize !== undefined ? { fontSize: el.fontSize } : {}),
        },
        ...(el.text !== undefined ? { text: el.text } : {}),
        ...(el.src !== undefined ? { src: el.src } : {}),
        ...(el.alt !== undefined ? { alt: el.alt } : {}),
      })),
  };
}
