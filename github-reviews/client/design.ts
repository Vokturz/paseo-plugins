import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import type { TextStyle } from "react-native";

type Theme = PluginSurfaceProps["theme"];
type Layout = PluginSurfaceProps["layout"];

const MONO = "monospace";
// Typed outside the `as const` token object, which would make the array readonly.
const TABULAR: TextStyle["fontVariant"] = ["tabular-nums"];

/**
 * Shared visual tokens, in the instrument style of the Wingman Lens cards: near-square corners,
 * thin rules, small uppercase monospace captions, tabular numbers, and colour kept for status
 * (workflow state, priority, overdue, errors) rather than decoration. Every card, chip and label
 * derives from this scale instead of re-inventing padding and font sizes inline.
 */
export function tokensFor(theme: Theme, layout: Layout) {
  const c = theme.colors;
  const compact = layout.compact;
  return {
    compact,
    touchTarget: layout.platform === "android" ? 48 : layout.platform === "ios" || compact ? 44 : 32,
    colors: c,
    radius: { sm: 2, md: 4, lg: 6, xl: 8 },
    card: {
      backgroundColor: c.surface0,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: c.border,
      padding: compact ? 14 : 18,
    },
    input: {
      color: c.foreground,
      backgroundColor: c.surface0,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 4,
      paddingHorizontal: 10,
      paddingVertical: 9,
      fontSize: compact ? 16 : 13,
    },
    focusRing: { outlineColor: c.foreground, outlineStyle: "solid" as const, outlineWidth: 2, outlineOffset: 2 },
    // Captions: the uppercase monospace labels that name every field, column and section.
    cap: { color: c.foregroundMuted, fontFamily: MONO, fontSize: 10, fontWeight: "600" as const, letterSpacing: 0.8, textTransform: "uppercase" as const },
    eyebrow: { color: c.foregroundMuted, fontFamily: MONO, fontSize: 10, fontWeight: "600" as const, letterSpacing: 0.8, textTransform: "uppercase" as const },
    title: { color: c.foreground, fontSize: compact ? 18 : 20, fontWeight: "800" as const, letterSpacing: -0.4, lineHeight: compact ? 23 : 25 },
    cardTitle: { color: c.foreground, fontSize: compact ? 18 : 20, fontWeight: "800" as const, letterSpacing: -0.4, lineHeight: compact ? 24 : 26 },
    heading: { color: c.foreground, fontSize: 14, fontWeight: "700" as const, letterSpacing: -0.1, lineHeight: 19 },
    body: { color: c.foreground, fontSize: compact ? 15 : 13.5, lineHeight: compact ? 23 : 21 },
    strong: { color: c.foreground, fontSize: 13, fontWeight: "600" as const, lineHeight: 19 },
    label: { color: c.foreground, fontSize: 12, fontWeight: "600" as const },
    muted: { color: c.foregroundMuted, fontSize: 12, lineHeight: 18 },
    mono: { color: c.foreground, fontFamily: MONO, fontSize: 11.5, lineHeight: 18 },
    // Counts, dates and identifiers line up in columns.
    num: { color: c.foregroundMuted, fontFamily: MONO, fontSize: 11, fontVariant: TABULAR },
    divider: { height: 1, backgroundColor: c.border },
    chip: { borderRadius: 2, borderWidth: 1, borderColor: c.border, paddingHorizontal: 6, paddingVertical: 2 },
  } as const;
}

export type Tokens = ReturnType<typeof tokensFor>;
