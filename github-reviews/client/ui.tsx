// Uses the same form primitives and visual tokens as Linear tickets: the Wingman Lens instrument
// style, with square corners, thin rules, monospace captions, and colour kept for status.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ComponentProps, ReactNode } from "react";
import { AccessibilityInfo, Animated, Image, Pressable, Text, View } from "react-native";
import { Icon } from "@getpaseo/plugin/client/react-native";
import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import type { Tokens } from "./design";
import { providerPng } from "./provider-icons";

type Theme = PluginSurfaceProps["theme"];

const SurfaceContext = createContext<{ t: Tokens; busy: boolean } | null>(null);

/** Keeps keyboard focus distinct from selection and makes small actions reachable on mobile. */
export function Interactive({ t, style, onFocus, onBlur, ...props }: ComponentProps<typeof Pressable> & { t: Tokens }) {
  const [focused, setFocused] = useState(false);
  return <Pressable {...props}
    onFocus={(event) => { setFocused(true); onFocus?.(event); }}
    onBlur={(event) => { setFocused(false); onBlur?.(event); }}
    style={(state) => [{ minHeight: t.touchTarget, minWidth: t.touchTarget, borderRadius: t.radius.sm },
      typeof style === "function" ? style(state) : style, focused && !props.disabled ? t.focusRing : undefined]} />;
}

/** Shares the surface tokens and its global busy flag so every action button dims consistently. */
export function SurfaceProvider({ t, busy, children }: { t: Tokens; busy: boolean; children: ReactNode }) {
  return <SurfaceContext.Provider value={{ t, busy }}>{children}</SurfaceContext.Provider>;
}

export interface ActionButtonProps {
  title: string; icon?: string; leading?: ReactNode; onPress: () => void;
  primary?: boolean; disabled?: boolean; chosen?: boolean; tone?: "default" | "danger";
  size?: "sm" | "md"; iconOnly?: boolean; stretch?: boolean;
}

/** ActionButton bound to the surrounding surface tokens. */
export function Button(props: ActionButtonProps) {
  const surface = useContext(SurfaceContext);
  if (!surface) throw new Error("Button must be rendered inside a SurfaceProvider.");
  return <ActionButton {...props} t={surface.t} disabled={props.disabled || surface.busy} />;
}

// Buttons read as instrument controls: square, thin-ruled, uppercase monospace captions.
// Selection is shown in ink (a heavier rule and fill); focus keeps its own outer ring.
export function ActionButton({ title, icon, leading, onPress, t, primary = false, disabled = false, chosen = false, tone = "default", size = "md", iconOnly = false, stretch = false }: ActionButtonProps & { t: Tokens }) {
  const [hovered, setHovered] = useState(false);
  const c = t.colors;
  const color = primary ? c.accentForeground : tone === "danger" ? c.statusDanger : chosen || hovered ? c.foreground : c.foregroundMuted;
  const height = Math.max(t.touchTarget, size === "sm" ? 28 : primary ? 40 : 32);
  return <Interactive t={t} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled, selected: chosen }} disabled={disabled} onPress={onPress}
    onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
    style={({ pressed }) => ({
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
      alignSelf: stretch ? "stretch" : "flex-start", minHeight: height, minWidth: height, maxWidth: "100%",
      paddingHorizontal: iconOnly ? 0 : size === "sm" ? 8 : primary ? 16 : 11,
      width: iconOnly ? height : undefined,
      borderRadius: t.radius.md, borderWidth: 1,
      borderColor: primary ? c.accent : tone === "danger" && hovered ? c.statusDanger : chosen ? c.foreground : hovered ? c.foregroundMuted : c.border,
      backgroundColor: primary ? c.accent : chosen ? c.surface2 : hovered || pressed ? c.surface1 : "transparent",
      opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
    })}>
    {leading ?? (icon ? <Icon name={icon} size={size === "sm" ? 12 : 14} color={color} /> : null)}
    {!iconOnly && <Text numberOfLines={1} style={{ ...t.cap, color, fontSize: primary ? 11.5 : size === "sm" ? 10 : 10.5, fontWeight: primary || chosen ? "700" : "600", flexShrink: 1 }}>{title}</Text>}
  </Interactive>;
}

// Brand marks ship their own colors, so they sit on a neutral tile instead of the accent fill.
export function BrandMark({ brand, label, theme, size = 18, radius }: { brand: string; label?: string; theme: Theme; size?: number; radius?: number }) {
  const uri = providerPng[brand];
  const box = size + 8;
  return <View style={{ width: box, height: box, borderRadius: radius ?? 4, backgroundColor: theme.colors.surface2, alignItems: "center", justifyContent: "center" }}>
    {uri ? <Image accessibilityLabel={label ?? brand} source={{ uri }} resizeMode="contain" style={{ width: size, height: size, ...(brand === "linear" ? { tintColor: theme.colors.foreground } : {}) }} /> : <Icon name="Bot" size={size} color={theme.colors.foregroundMuted} />}
  </View>;
}

export function ProviderMark({ provider, theme, size = 18 }: { provider: string; theme: Theme; size?: number }) {
  const normalized = provider.toLowerCase();
  const brand = Object.keys(providerPng).find((name) => normalized.includes(name));
  return <BrandMark brand={brand ?? ""} label={provider} theme={theme} size={size} />;
}

/** The surface header: a mark, a caption, the title, and its actions on the right. */
export function SurfaceHeader({ t, caption, title, icon, actions }: { t: Tokens; caption: string; title: string; icon: string; actions?: ReactNode }) {
  const c = t.colors;
  return <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 200 }}>
      <View style={{ width: 26, height: 26, borderRadius: 4, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
        <Icon name={icon} size={15} color={c.foreground} />
      </View>
      <View style={{ gap: 1, flex: 1 }}>
        <Text style={t.cap}>{caption}</Text>
        <Text accessibilityRole="header" style={t.title}>{title}</Text>
      </View>
    </View>
    {actions && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>{actions}</View>}
  </View>;
}

/** A section title, optionally numbered ("01") the way Lens numbers its blocks. */
export function SectionHeading({ title, subtitle, icon, index, trailing, t }: { title: string; subtitle?: string; icon?: string; index?: number; trailing?: ReactNode; t: Tokens }) {
  const c = t.colors;
  return <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
    <View style={{ flex: 1, gap: 3 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {index !== undefined ? <Text style={{ ...t.num, fontSize: 10, fontWeight: "600", letterSpacing: 0.6 }}>{String(index).padStart(2, "0")}</Text>
          : icon ? <Icon name={icon} size={13} color={c.foregroundMuted} /> : null}
        <Text style={{ ...t.heading, flexShrink: 1 }}>{title}</Text>
      </View>
      {subtitle && <Text style={t.muted}>{subtitle}</Text>}
    </View>
    {trailing}
  </View>;
}

export function FieldLabel({ title, icon, hint, t }: { title: string; icon?: string; hint?: string; t: Tokens }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
    {icon && <Icon name={icon} size={11} color={t.colors.foregroundMuted} />}
    <Text style={t.cap}>{title}</Text>
    {hint && <Text style={{ ...t.muted, fontSize: 11 }}>· {hint}</Text>}
  </View>;
}

export function Divider({ t, spaced = false }: { t: Tokens; spaced?: boolean }) {
  return <View style={{ ...t.divider, marginVertical: spaced ? 6 : 2 }} />;
}

/** A ruled caption chip for facts and states: a review status, a draft, a label. */
export function Tag({ label, t, icon, color }: { label: string; t: Tokens; icon?: string; color?: string }) {
  return <View style={{ ...t.chip, flexDirection: "row", alignItems: "center", gap: 4, maxWidth: 260 }}>
    {icon && <Icon name={icon} size={10} color={color ?? t.colors.foregroundMuted} />}
    <Text numberOfLines={1} style={{ ...t.cap, fontSize: 9.5, color: color ?? t.colors.foregroundMuted, flexShrink: 1 }}>{label}</Text>
  </View>;
}

/** An active filter, removable with one tap. */
export function FilterChip({ label, icon, t, onRemove, disabled = false }: { label: string; icon?: string; t: Tokens; onRemove: () => void; disabled?: boolean }) {
  const c = t.colors;
  return <Interactive t={t} accessibilityRole="button" accessibilityLabel={`Remove filter ${label}`} disabled={disabled} onPress={onRemove}
    style={({ pressed }) => ({ ...t.chip, minHeight: 26, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 5, maxWidth: 260, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 })}>
    {icon && <Icon name={icon} size={11} color={c.foregroundMuted} />}
    <Text numberOfLines={1} style={{ color: c.foreground, fontSize: 11, flexShrink: 1 }}>{label}</Text>
    <Icon name="X" size={11} color={c.foregroundMuted} />
  </Interactive>;
}

export function Callout({ message, t, tone = "warning", action }: { message: string; t: Tokens; tone?: "warning" | "danger" | "info"; action?: ReactNode }) {
  const color = tone === "danger" ? t.colors.statusDanger : tone === "info" ? t.colors.foregroundMuted : t.colors.statusWarning;
  const icon = tone === "danger" ? "CircleAlert" : tone === "info" ? "Info" : "TriangleAlert";
  return <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 9, backgroundColor: t.colors.surface1, borderRadius: t.radius.sm, borderLeftWidth: 2, borderLeftColor: color, paddingVertical: 10, paddingHorizontal: 12 }}>
    <Icon name={icon} size={13} color={color} />
    <Text style={{ ...t.muted, color: t.colors.foreground, flex: 1 }}>{message}</Text>
    {action && <View style={{ flexShrink: 0 }}>{action}</View>}
  </View>;
}

export function Skeleton({ t, width, height = 12, radius = 2 }: { t: Tokens; width: number | `${number}%`; height?: number; radius?: number }) {
  const opacity = useRef(new Animated.Value(0.45)).current;
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let mounted = true;
    let changed = false;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => { changed = true; setReduceMotion(enabled); });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => { if (mounted && !changed) setReduceMotion(enabled); }).catch(() => {});
    return () => { mounted = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (reduceMotion) { opacity.setValue(0.6); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 750, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.45, duration: 750, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);
  return <Animated.View style={{ width, height, borderRadius: radius, backgroundColor: t.colors.surface2, opacity }} />;
}
