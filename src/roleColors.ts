/**
 * roleColors.ts — presentation-only accent colors per element role.
 * Used by the demo shell (canvas hover highlight + panel rows). The resolver
 * never sees these; they carry no layout meaning.
 */

import type { Role } from "./spec";

export const ROLE_COLORS: Record<Role, { main: string; glow: string }> = {
  primary: { main: "#818cf8", glow: "rgba(129, 140, 248, 0.6)" },
  hero: { main: "#34d399", glow: "rgba(52, 211, 153, 0.55)" },
  secondary: { main: "#22d3ee", glow: "rgba(34, 211, 238, 0.55)" },
  action: { main: "#fbbf24", glow: "rgba(251, 191, 36, 0.55)" },
  branding: { main: "#f87171", glow: "rgba(248, 113, 113, 0.55)" },
};
