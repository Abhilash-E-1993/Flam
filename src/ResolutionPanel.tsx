/**
 * ResolutionPanel.tsx — resolver telemetry: which surface, how many elements
 * survived, what was dropped, and the exact resolved geometry of every
 * element. Hovering a row highlights the matching element on the canvas —
 * a pure UI affordance that makes the resolver's output inspectable.
 */

import { type CSSProperties } from "react";
import { TriangleAlert } from "lucide-react";
import type { ResolvedLayout } from "@/resolver";
import { ROLE_COLORS } from "@/roleColors";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

function Stat({ value, label, tone }: { value: number; label: string; tone?: "ok" | "warn" }) {
  return (
    <div className="rounded-lg border bg-muted/40 px-3 py-2.5 text-center">
      <div
        className={cn(
          "font-mono text-xl font-semibold",
          tone === "ok" && "text-emerald-400",
          tone === "warn" && "text-amber-400",
        )}
      >
        {value}
      </div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
    </div>
  );
}

export default function ResolutionPanel({
  layout,
  hotId,
  onHover,
}: {
  layout: ResolvedLayout;
  hotId: string | null;
  onHover: (id: string | null) => void;
}) {
  const visibleCount = layout.elements.filter((el) => el.visible).length;
  const droppedCount = layout.dropped.length;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Layout Resolution</CardTitle>
        <Badge variant="outline" className="font-mono">
          {layout.orientation}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid grid-cols-3 gap-2">
          <Stat value={layout.elements.length} label="elements" />
          <Stat value={visibleCount} label="visible" tone="ok" />
          <Stat value={droppedCount} label="dropped" tone={droppedCount > 0 ? "warn" : undefined} />
        </div>

        <Separator />

        <dl className="space-y-2 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">Surface</dt>
            <dd className="font-mono text-xs">{layout.surface.name}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">Canvas</dt>
            <dd className="font-mono text-xs">
              {layout.surface.width} × {layout.surface.height}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">Safe area</dt>
            <dd className="font-mono text-xs">
              {layout.usable.width} × {layout.usable.height}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">Dropped</dt>
            <dd
              className={cn(
                "font-mono text-xs",
                droppedCount > 0 ? "text-amber-400" : "text-muted-foreground",
              )}
            >
              {droppedCount > 0 ? layout.dropped.join(", ") : "none"}
            </dd>
          </div>
        </dl>

        {droppedCount > 0 && (
          <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-200 [&>svg]:text-amber-300">
            <TriangleAlert />
            <AlertTitle>Priority degradation</AlertTitle>
            <AlertDescription className="text-amber-200/80">
              Space ran out, so the lowest-priority element ({layout.dropped.join(", ")}) was
              dropped first. Headline &amp; CTA stay protected.
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-1">
          {layout.elements.map((el) => {
            const style = { "--rc": ROLE_COLORS[el.role].main } as CSSProperties;
            if (!el.visible) {
              return (
                <div
                  key={el.id}
                  style={style}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 opacity-55"
                >
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: "var(--rc)" }}
                  />
                  <span className="text-sm">{el.id}</span>
                  <span className="rounded border px-1 font-mono text-[10px] text-muted-foreground">
                    P{el.priority}
                  </span>
                  <span className="ml-auto font-mono text-xs text-amber-400/80">dropped</span>
                </div>
              );
            }
            return (
              <button
                key={el.id}
                type="button"
                style={style}
                onMouseEnter={() => onHover(el.id)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(el.id)}
                onBlur={() => onHover(null)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-md border border-transparent px-2.5 py-1.5 text-left outline-none transition-colors hover:border-border hover:bg-accent focus-visible:border-border focus-visible:bg-accent",
                  hotId === el.id && "border-border bg-accent",
                )}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: "var(--rc)", boxShadow: "0 0 10px var(--rc)" }}
                />
                <span className="text-sm">{el.id}</span>
                <span className="rounded border px-1 font-mono text-[10px] text-muted-foreground">
                  P{el.priority}
                </span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">
                  {el.x},{el.y} · {el.width}×{el.height}
                  {el.fontSize !== undefined ? ` · ${el.fontSize}px` : ""}
                </span>
              </button>
            );
          })}
        </div>

        {layout.warnings.length > 0 && (
          <ul className="space-y-1 text-xs leading-5 text-amber-300/80">
            {layout.warnings.map((warning, i) => (
              <li key={i}>— {warning}</li>
            ))}
          </ul>
        )}

        <p className="text-xs leading-5 text-muted-foreground">
          Geometry from{" "}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground/80">
            resolveLayout(adSpec, surface)
          </code>{" "}
          — hover a row to find it on the canvas.
        </p>
      </CardContent>
    </Card>
  );
}