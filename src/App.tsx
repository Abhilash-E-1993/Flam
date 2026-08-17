/**
 * App.tsx — the interactive demo shell.
 *
 * One ad spec + one chosen surface → resolveLayout() → generic renderer.
 * The UI never decides layout: no media queries, no per-surface JSX branches.
 * Switching surfaces simply re-runs the TypeScript resolver and re-paints.
 * Shell styling: Tailwind CSS + shadcn/ui-style components (presentation only).
 */

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Monitor, PanelBottom, Smartphone, Square } from "lucide-react";
import { exampleAd } from "@/spec";
import { SURFACES, type SurfaceKey, type SurfaceProfile } from "@/surfaces";
import { resolveLayout } from "@/resolver";
import { toRenderable } from "@/render-dom";
import AdPreview from "@/AdPreview";
import ResolutionPanel from "@/ResolutionPanel";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const SURFACE_KEYS = Object.keys(SURFACES) as SurfaceKey[];

/** Picker glyph derived from surface geometry (aspect ratio) — never from a name. */
function SurfaceIcon({ width, height }: { width: number; height: number }) {
  const aspect = width / height;
  const cls = "size-4";
  if (aspect >= 3) return <PanelBottom className={cls} />;
  if (aspect > 1.1) return <Monitor className={cls} />;
  if (aspect < 0.9) return <Smartphone className={cls} />;
  return <Square className={cls} />;
}

export default function App() {
  const [surfaceKey, setSurfaceKey] = useState<SurfaceKey>("mobilePortrait");
  const [hotId, setHotId] = useState<string | null>(null);
  const surface: SurfaceProfile = SURFACES[surfaceKey];

  // The resolver (pure TypeScript, React-free) makes every layout decision.
  const { layout, resolveMs } = useMemo(() => {
    const start = performance.now();
    const resolved = resolveLayout(exampleAd, surface);
    return { layout: resolved, resolveMs: performance.now() - start };
  }, [surface]);
  const scene = useMemo(() => toRenderable(layout), [layout]);

  // ← / → cycle surfaces (demo convenience only; layout still comes from the resolver).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      const index = SURFACE_KEYS.indexOf(surfaceKey);
      const delta = event.key === "ArrowRight" ? 1 : -1;
      setSurfaceKey(SURFACE_KEYS[(index + delta + SURFACE_KEYS.length) % SURFACE_KEYS.length]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [surfaceKey]);

  return (
    <div className="relative min-h-screen min-w-[1060px]">
      <div className="bg-grid pointer-events-none absolute inset-x-0 top-0 h-[540px]" aria-hidden />
      <div className="glow glow--a" aria-hidden />
      <div className="glow glow--b" aria-hidden />

      <div className="relative mx-auto max-w-6xl px-6 pb-10">
        <header
          className="rise flex items-center justify-between py-5"
          style={{ animationDelay: "0ms" }}
        >
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center rounded-xl border bg-card">
              <img src="/logo.svg" alt="" className="size-5" />
            </div>
            <span className="text-sm font-semibold tracking-tight">Adaptive Layout Engine</span>
            <Badge variant="secondary">TS constraint resolver</Badge>
          </div>
          <Badge variant="outline" className="gap-2 py-1">
            <span className="relative flex size-2">
              <span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative size-2 rounded-full bg-emerald-400" />
            </span>
            live resolver
          </Badge>
        </header>

        <section className="rise pb-10 pt-12 text-center" style={{ animationDelay: "70ms" }}>
          <h1 className="text-balance text-5xl font-extrabold tracking-tight">
            One ad spec. <span className="grad-text">Every surface.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-pretty text-sm leading-6 text-muted-foreground">
            A single declarative spec re-composed in real time by a TypeScript constraint resolver.
            No media queries. No per-surface markup. The renderer below only paints the geometry
            the resolver returns.
          </p>
          <div className="mt-6 flex items-center justify-center gap-2">
            <Badge variant="outline" className="gap-1.5 px-3 py-1">
              <b className="font-mono">{SURFACE_KEYS.length}</b> surfaces
            </Badge>
            <Badge variant="outline" className="gap-1.5 px-3 py-1">
              <b className="font-mono">{exampleAd.elements.length}</b> elements
            </Badge>
            <Badge variant="outline" className="gap-1.5 px-3 py-1">
              <b className="font-mono">1</b> generic renderer
            </Badge>
            <Badge variant="outline" className="gap-1.5 px-3 py-1">
              <b className="font-mono">0</b> media queries
            </Badge>
          </div>
        </section>

        <nav
          className="rise flex items-center justify-center gap-3"
          style={{ animationDelay: "140ms" }}
          aria-label="Choose a surface"
        >
          <ToggleGroup
            type="single"
            value={surfaceKey}
            onValueChange={(value) => {
              if (value) setSurfaceKey(value as SurfaceKey);
            }}
            className="rounded-2xl border bg-card/70 p-1.5 shadow-lg backdrop-blur"
          >
            {SURFACE_KEYS.map((key) => (
              <ToggleGroupItem
                key={key}
                value={key}
                aria-label={SURFACES[key].name}
                className="h-auto flex-col gap-1 rounded-xl px-4 py-2.5 data-[state=on]:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]"
              >
                <SurfaceIcon width={SURFACES[key].width} height={SURFACES[key].height} />
                <span className="text-xs font-medium leading-none">{SURFACES[key].name}</span>
                <span className="font-mono text-[10px] leading-none text-muted-foreground/70">
                  {SURFACES[key].width}×{SURFACES[key].height}
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                tabIndex={0}
                className="flex cursor-help items-center gap-1 rounded-lg border bg-card px-2.5 py-2 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <kbd className="rounded border bg-muted px-1 font-mono text-[10px]">←</kbd>
                <kbd className="rounded border bg-muted px-1 font-mono text-[10px]">→</kbd>
              </span>
            </TooltipTrigger>
            <TooltipContent>Use arrow keys to switch surfaces</TooltipContent>
          </Tooltip>
        </nav>

        {surface.note ? (
          <p className="rise mt-4 text-center text-xs text-amber-300/90">{surface.note}</p>
        ) : null}

        <main
          className="rise mt-8 grid grid-cols-[minmax(0,1fr)_370px] items-start gap-5"
          style={{ animationDelay: "210ms" }}
        >
          <AdPreview layout={layout} scene={scene} resolveMs={resolveMs} hotId={hotId} />
          <ResolutionPanel layout={layout} hotId={hotId} onHover={setHotId} />
        </main>

        <footer className="rise mt-14 border-t pt-6" style={{ animationDelay: "280ms" }}>
          <div className="flex items-center justify-center gap-2 font-mono text-xs text-muted-foreground">
            <span className="rounded-md border bg-card px-2 py-1">spec.ts</span>
            <ArrowRight className="size-3.5" />
            <span className="rounded-md border bg-card px-2 py-1">surfaces.ts</span>
            <ArrowRight className="size-3.5" />
            <span className="rounded-md border border-indigo-400/40 bg-indigo-400/10 px-2 py-1 text-indigo-300">
              resolveLayout()
            </span>
            <ArrowRight className="size-3.5" />
            <span className="rounded-md border bg-card px-2 py-1">ResolvedLayout</span>
            <ArrowRight className="size-3.5" />
            <span className="rounded-md border bg-card px-2 py-1">generic renderer</span>
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground/70">
            The resolver never sees React. The UI never sees the algorithm.
          </p>
        </footer>
      </div>
    </div>
  );
}