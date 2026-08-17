/**
 * AdPreview.tsx — the single generic renderer.
 *
 * Paints whatever the TypeScript resolver produced: one code path for every
 * surface, switching only on element.type. The canvas keeps its real surface
 * dimensions and is visually fitted to the page with a CSS transform — all
 * geometry (x/y/width/height/fontSize) comes from the resolved layout.
 *
 * The morphing is purely presentational (FLIP via the Web Animations API):
 * when the resolver hands an existing element a new box, we invert the delta
 * with a transform and animate to identity, so the ad visibly re-composes
 * while resting exactly on resolved geometry.
 */

import { useLayoutEffect, useRef, type CSSProperties, type RefObject } from "react";
import type { RenderableElement, RenderableScene } from "@/render-dom";
import type { ResolvedLayout } from "@/resolver";
import { ROLE_COLORS } from "@/roleColors";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const PREVIEW_MAX_WIDTH = 720;
const PREVIEW_MAX_HEIGHT = 540;
const MORPH = { duration: 480, easing: "cubic-bezier(.22,1,.36,1)" } as const;

/**
 * Presentation-only typography fit: start from the resolver's font size and
 * shrink just enough that the copy fits its resolved box on one line.
 * Never touches geometry — placement stays the resolver's output.
 */
function fitFontSize(text: string, baseFontSize: number, width: number, height: number): number {
  const estimatedWidth = text.length * baseFontSize * 0.62;
  const byWidth =
    estimatedWidth > width ? (baseFontSize * width) / Math.max(estimatedWidth, 1) : baseFontSize;
  return Math.max(8, Math.floor(Math.min(baseFontSize, height / 1.25, byWidth)));
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** FLIP morph between resolved boxes + staggered first-entry animation. */
function useMorph(ref: RefObject<HTMLElement | null>, box: Box, index: number): void {
  const prev = useRef<Box | null>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const before = prev.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) {
      if (before === null) {
        node.animate(
          [
            { opacity: 0, transform: "scale(.86)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 420, delay: 130 + index * 60, easing: MORPH.easing, fill: "backwards" },
        );
      } else {
        const dx = before.left - box.left;
        const dy = before.top - box.top;
        const sx = box.width > 0 ? before.width / box.width : 1;
        const sy = box.height > 0 ? before.height / box.height : 1;
        if (dx !== 0 || dy !== 0 || Math.abs(sx - 1) > 0.001 || Math.abs(sy - 1) > 0.001) {
          node.animate(
            [
              { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
              { transform: "none" },
            ],
            MORPH,
          );
        }
      }
    }
    prev.current = box;
  }, [ref, box.left, box.top, box.width, box.height, index]);
}

/** Renders one resolved element, regardless of which surface produced it. */
function AdElementView({
  el,
  index,
  hot,
}: {
  el: RenderableElement;
  index: number;
  hot: boolean;
}) {
  const ref = useRef<HTMLElement | null>(null);
  useMorph(
    ref,
    { left: el.style.left, top: el.style.top, width: el.style.width, height: el.style.height },
    index,
  );

  const colors = ROLE_COLORS[el.role];
  const geometry = {
    position: "absolute" as const,
    left: el.style.left,
    top: el.style.top,
    width: el.style.width,
    height: el.style.height,
    "--rc": colors.main,
    "--rcg": colors.glow,
  } as CSSProperties;
  const bindRef = (node: HTMLElement | null) => {
    ref.current = node;
  };

  if (el.type === "image") {
    const radius = Math.max(3, Math.min(16, el.style.height * 0.07));
    return (
      <img
        ref={bindRef}
        className={cn("ad-el ad-image", `ad-image--${el.role}`, hot && "is-hot")}
        style={{
          ...geometry,
          objectFit: el.role === "branding" ? "contain" : "cover",
          borderRadius: radius,
        }}
        src={el.src}
        alt={el.alt ?? ""}
        draggable={false}
      />
    );
  }

  if (el.type === "button") {
    const fontSize = fitFontSize(
      el.text ?? "",
      el.style.height * 0.36,
      el.style.width * 0.82,
      el.style.height,
    );
    return (
      <div
        ref={bindRef}
        className={cn("ad-el ad-cta", hot && "is-hot")}
        style={{ ...geometry, borderRadius: el.style.height / 2, fontSize }}
      >
        {el.text}
      </div>
    );
  }

  if (el.type === "text") {
    const fontSize = fitFontSize(
      el.text ?? "",
      el.style.fontSize ?? 16,
      el.style.width,
      el.style.height,
    );
    return (
      <div
        ref={bindRef}
        className={cn("ad-el ad-text", `ad-text--${el.role}`, hot && "is-hot")}
        style={{ ...geometry, fontSize }}
      >
        {el.text}
      </div>
    );
  }

  return null;
}

export default function AdPreview({
  layout,
  scene,
  resolveMs,
  hotId,
}: {
  layout: ResolvedLayout;
  scene: RenderableScene;
  resolveMs: number;
  hotId: string | null;
}) {
  // Purely visual fit — the resolver's coordinates are used unscaled.
  const scale = Math.min(1, PREVIEW_MAX_WIDTH / scene.width, PREVIEW_MAX_HEIGHT / scene.height);

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex items-center justify-between border-b px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span className="flex gap-1.5" aria-hidden>
            <i className="size-2.5 rounded-full bg-white/15" />
            <i className="size-2.5 rounded-full bg-white/15" />
            <i className="size-2.5 rounded-full bg-white/15" />
          </span>
          <span className="text-sm font-medium">{layout.surface.name}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="font-mono">
            {scene.width}×{scene.height}
          </Badge>
          <Badge variant="outline" className="font-mono">
            {scene.orientation}
          </Badge>
          <Badge variant="outline" className="font-mono">
            {Math.round(scale * 100)}%
          </Badge>
          <Badge variant="outline" className="border-amber-400/40 font-mono text-amber-300">
            {resolveMs.toFixed(2)} ms
          </Badge>
        </div>
      </div>

      <div className="stage-bg px-6 py-8">
        <div className="flex flex-col items-center">
          <div
            className="overflow-hidden rounded-lg bg-black shadow-[0_24px_70px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
            style={{
              width: Math.round(scene.width * scale),
              height: Math.round(scene.height * scale),
            }}
          >
            <div
              className="ad-canvas"
              style={{ width: scene.width, height: scene.height, transform: `scale(${scale})` }}
            >
              <div
                className="ad-safearea"
                style={{
                  left: layout.usable.x,
                  top: layout.usable.y,
                  width: layout.usable.width,
                  height: layout.usable.height,
                }}
              />
              {scene.elements.map((el, index) => (
                <AdElementView key={el.id} el={el} index={index} hot={el.id === hotId} />
              ))}
            </div>
          </div>
          <span className="mt-3 text-xs text-muted-foreground">dashed outline = safe area</span>
        </div>
      </div>
    </Card>
  );
}