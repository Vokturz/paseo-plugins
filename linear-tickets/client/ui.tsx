import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AccessibilityInfo, Animated, Image, Pressable, Text, View } from "react-native";
import { Icon } from "@getpaseo/plugin/client/react-native";
import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import type { Tokens } from "./design";
import { formatPriority, hasPriority, priorityTone, statusIcon, statusTone, type PriorityTone, type StatusIconKind, type StatusTone } from "./issue-list";
import { providerPng } from "./provider-icons";

type Theme = PluginSurfaceProps["theme"];

const SurfaceContext = createContext<{ t: Tokens; busy: boolean } | null>(null);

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
// Selection is shown in ink (a heavier rule and fill), never in a decorative colour.
export function ActionButton({ title, icon, leading, onPress, t, primary = false, disabled = false, chosen = false, tone = "default", size = "md", iconOnly = false, stretch = false }: ActionButtonProps & { t: Tokens }) {
  const [hovered, setHovered] = useState(false);
  const c = t.colors;
  const color = primary ? c.accentForeground : tone === "danger" ? c.statusDanger : chosen ? c.foreground : hovered ? c.foreground : c.foregroundMuted;
  const height = Math.max(t.touchTarget, size === "sm" ? 28 : primary ? 40 : 32);
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled, selected: chosen }} aria-disabled={disabled} aria-pressed={chosen} disabled={disabled} onPress={onPress}
    onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
    style={({ pressed }) => ({
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
      alignSelf: stretch ? "stretch" : "flex-start", minHeight: height,
      paddingHorizontal: iconOnly ? 0 : size === "sm" ? 8 : primary ? 16 : 11,
      minWidth: height, maxWidth: "100%",
      width: iconOnly ? height : undefined,
      borderRadius: t.radius.md, borderWidth: 1,
      // React Native Web can keep focus after another filter is pressed, so only the chosen
      // state (not focus) gets the heavier rule; otherwise two chips would look selected.
      borderColor: primary ? c.accent : tone === "danger" && hovered ? c.statusDanger : chosen ? c.foreground : hovered ? c.foregroundMuted : c.border,
      backgroundColor: primary ? c.accent : chosen ? c.surface2 : hovered || pressed ? c.surface1 : "transparent",
      opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
    })}>
    {leading ?? (icon ? <Icon name={icon} size={size === "sm" ? 12 : 14} color={color} /> : null)}
    {!iconOnly && <Text numberOfLines={1} style={{ ...t.cap, color, fontSize: primary ? 11.5 : size === "sm" ? 10 : 10.5, fontWeight: primary || chosen ? "700" : "600", flexShrink: 1 }}>{title}</Text>}
  </Pressable>;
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

export function Disclosure({ title, t, children }: { title: string; t: Tokens; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  return <View style={{ gap: 10 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded }} aria-expanded={expanded} onPress={() => setExpanded(!expanded)}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, minHeight: t.touchTarget, borderTopWidth: 1, borderTopColor: t.colors.border, opacity: pressed ? 0.7 : 1 })}>
      <Icon name={expanded ? "ChevronDown" : "ChevronRight"} size={13} color={t.colors.foregroundMuted} />
      <Text style={{ ...t.cap, flexShrink: 1 }}>{title}</Text>
    </Pressable>
    {expanded && children}
  </View>;
}

export function Divider({ t, spaced = false }: { t: Tokens; spaced?: boolean }) {
  return <View style={{ ...t.divider, marginVertical: spaced ? 6 : 2 }} />;
}

const STATUS_TONES: Record<StatusTone, { color: (t: Tokens) => string; dim?: boolean }> = {
  done: { color: (t) => t.colors.statusSuccess },
  canceled: { color: (t) => t.colors.foregroundMuted, dim: true },
  active: { color: (t) => t.colors.statusWarning },
  review: { color: (t) => t.colors.accent },
  backlog: { color: (t) => t.colors.foregroundMuted },
  neutral: { color: (t) => t.colors.foregroundMuted, dim: true },
};

function StatusIcon({ kind, color }: { kind: StatusIconKind; color: string }) {
  if (kind === "Circle") return <View style={{ width: 11, height: 11, borderRadius: 6, borderWidth: 1.5, borderColor: color }} />;
  if (kind === "CircleFilled") return <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: color }} />;
  return <Icon name={kind} size={12} color={color} />;
}

export function StatusMark({ status, statusType = "", t }: { status: string; statusType?: string; t: Tokens }) {
  const tone = STATUS_TONES[statusTone(status, statusType)];
  return <StatusIcon kind={statusIcon(status, statusType)} color={tone.color(t)} />;
}

// Compact: the coloured mark carries the state, the name stays in ink. Full: a ruled caption chip.
export function StatusBadge({ status, statusType, t, compact = false }: { status: string; statusType?: string; t: Tokens; compact?: boolean }) {
  const tone = STATUS_TONES[statusTone(status, statusType ?? "")];
  const icon = statusIcon(status, statusType ?? "");
  const color = tone.color(t);
  if (compact) return <View style={{ flexDirection: "row", alignItems: "center", gap: 7, maxWidth: "100%" }}>
    <StatusIcon kind={icon} color={color} />
    <Text numberOfLines={1} style={{ color: tone.dim ? t.colors.foregroundMuted : t.colors.foreground, fontSize: 12, flexShrink: 1 }}>{status || "No status"}</Text>
  </View>;
  return <View style={{ ...t.chip, flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingVertical: 3, maxWidth: "100%" }}>
    <StatusIcon kind={icon} color={color} />
    <Text numberOfLines={1} style={{ ...t.cap, color, flexShrink: 1, opacity: tone.dim ? 0.85 : 1 }}>{status || "No status"}</Text>
  </View>;
}

export function Segmented<Value extends string>({ label, options, value, onChange, t, disabled = false }: {
  label: string; options: { value: Value; label: string; icon?: string }[]; value: Value; onChange: (value: Value) => void; t: Tokens; disabled?: boolean;
}) {
  const c = t.colors;
  return <View accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", maxWidth: "100%", borderWidth: 1, borderColor: c.border, borderRadius: t.radius.md, overflow: "hidden", alignSelf: "flex-start" }}>
    {options.map((option, index) => {
      const chosen = option.value === value;
      return <Pressable key={option.value} accessibilityRole="button" accessibilityLabel={`${label}: ${option.label}`} accessibilityState={{ selected: chosen, disabled }} aria-pressed={chosen} aria-disabled={disabled} disabled={disabled} onPress={() => onChange(option.value)}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: t.touchTarget, maxWidth: "100%", gap: 6, paddingHorizontal: 10,
          borderLeftWidth: index ? 1 : 0, borderLeftColor: c.border,
          backgroundColor: chosen ? c.surface2 : pressed ? c.surface1 : "transparent", opacity: disabled ? 0.45 : 1 }) }>
        {option.icon && <Icon name={option.icon} size={12} color={chosen ? c.foreground : c.foregroundMuted} />}
        <Text style={{ ...t.cap, color: chosen ? c.foreground : c.foregroundMuted, fontWeight: chosen ? "700" : "600" }}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}

export function statusAccent(status: string, statusType: string, t: Tokens) {
  return STATUS_TONES[statusTone(status, statusType)].color(t);
}

const PRIORITY_TONES: Record<PriorityTone, { icon: string; color: (t: Tokens) => string }> = {
  urgent: { icon: "Flame", color: (t) => t.colors.statusDanger },
  high: { icon: "SignalHigh", color: (t) => t.colors.statusWarning },
  medium: { icon: "SignalMedium", color: (t) => t.colors.foreground },
  low: { icon: "SignalLow", color: (t) => t.colors.foregroundMuted },
  none: { icon: "SignalZero", color: (t) => t.colors.foregroundMuted },
};

export function PriorityMark({ priority, t, showLabel = false }: { priority: string; t: Tokens; showLabel?: boolean }) {
  if (!hasPriority(priority)) return showLabel ? <Text style={t.cap}>No priority</Text> : null;
  const label = formatPriority(priority);
  const tone = PRIORITY_TONES[priorityTone(priority)];
  const color = tone.color(t);
  return <View accessibilityLabel={`Priority: ${label}`} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
    <Icon name={tone.icon} size={13} color={color} />
    {showLabel && <Text style={{ ...t.cap, color }}>{label}</Text>}
  </View>;
}

/** A Linear label: its colour as a dot, the name in plain text. */
export function LabelChip({ label, t, color, icon, onRemove }: { label: string; t: Tokens; color?: string; icon?: string; onRemove?: () => void }) {
  const body = <>
    {icon ? <Icon name={icon} size={11} color={color ?? t.colors.foregroundMuted} /> : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color ?? t.colors.foregroundMuted }} />}
    <Text numberOfLines={1} style={{ color: t.colors.foreground, fontSize: 11, flexShrink: 1 }}>{label}</Text>
    {onRemove && <Icon name="X" size={11} color={t.colors.foregroundMuted} />}
  </>;
  const style = { ...t.chip, flexDirection: "row" as const, alignItems: "center" as const, gap: 5, maxWidth: 240 };
  return onRemove
    ? <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${label}`} onPress={onRemove} style={({ pressed }) => ({ ...style, minHeight: 26, opacity: pressed ? 0.7 : 1 })}>{body}</Pressable>
    : <View style={style}>{body}</View>;
}

/** A ruled caption chip for facts rather than labels: a project, a cycle, a tier, points. */
export function Tag({ label, t, icon, color }: { label: string; t: Tokens; icon?: string; color?: string }) {
  return <View style={{ ...t.chip, flexDirection: "row", alignItems: "center", gap: 4, maxWidth: 220 }}>
    {icon && <Icon name={icon} size={10} color={color ?? t.colors.foregroundMuted} />}
    <Text numberOfLines={1} style={{ ...t.cap, fontSize: 9.5, color: color ?? t.colors.foregroundMuted, flexShrink: 1 }}>{label}</Text>
  </View>;
}

export type ChipData = string | { label: string; color?: string; icon?: string };

/** One cell of a spec sheet: a caption over its value. */
export function MetaItem({ icon, label, value, t, chips }: { icon: string; label: string; value?: string; t: Tokens; chips?: ChipData[] }) {
  return <View style={{ flexBasis: t.compact ? "44%" : 150, flexGrow: 1, gap: 4, minWidth: t.compact ? 100 : 130 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
      <Icon name={icon} size={10} color={t.colors.foregroundMuted} />
      <Text style={{ ...t.cap, fontSize: 9.5 }}>{label}</Text>
    </View>
    {chips?.length
      ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>{chips.map((chip) => typeof chip === "string"
        ? <LabelChip key={chip} label={chip} t={t} />
        : <LabelChip key={chip.label} label={chip.label} color={chip.color} icon={chip.icon} t={t} />)}</View>
      : <Text numberOfLines={2} style={t.strong}>{value || "—"}</Text>}
  </View>;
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

/** A setting that is on or off: a square check, what it does, and what that means. */
export function ToggleRow({ title, description, value, onChange, t, disabled = false }: { title: string; description?: string; value: boolean; onChange: (next: boolean) => void; t: Tokens; disabled?: boolean }) {
  const c = t.colors;
  return <Pressable accessibilityRole="switch" accessibilityLabel={title} accessibilityState={{ checked: value, disabled }} aria-checked={value} disabled={disabled} onPress={() => onChange(!value)}
    style={({ pressed }) => ({ flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 4, minHeight: t.touchTarget, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 })}>
    <View style={{ width: 15, height: 15, marginTop: 2, borderRadius: 2, borderWidth: 1.5, borderColor: value ? c.statusSuccess : c.foregroundMuted, backgroundColor: value ? c.statusSuccess : "transparent", alignItems: "center", justifyContent: "center" }}>
      {value && <Icon name="Check" size={11} color={c.surface0} />}
    </View>
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={t.strong}>{title}</Text>
      {description && <Text style={t.muted}>{description}</Text>}
    </View>
  </Pressable>;
}

export function Skeleton({ t, width, height = 12, radius = 2 }: { t: Tokens; width: number | `${number}%`; height?: number; radius?: number }) {
  const opacity = useRef(new Animated.Value(0.45)).current;
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (active) setReduceMotion(value); }, () => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (reduceMotion) { opacity.setValue(0.65); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 750, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.45, duration: 750, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);
  return <Animated.View style={{ width, height, borderRadius: radius, backgroundColor: t.colors.surface2, opacity }} />;
}

export function EmptyState({ icon, title, description, t, action }: { icon: string; title: string; description: string; t: Tokens; action?: ReactNode }) {
  return <View style={{ borderWidth: 1, borderStyle: "dashed", borderColor: t.colors.border, borderRadius: t.radius.md, paddingVertical: 32, paddingHorizontal: 16, alignItems: "center", gap: 8 }}>
    <Icon name={icon} size={20} color={t.colors.foregroundMuted} />
    <Text style={t.heading}>{title}</Text>
    <Text style={{ ...t.muted, textAlign: "center", maxWidth: 420 }}>{description}</Text>
    {action}
  </View>;
}
