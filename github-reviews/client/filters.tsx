import type { SettingsState } from "@getpaseo/plugin/client";
import { useState } from "react";
import { Icon } from "@getpaseo/plugin/client/react-native";
import { Text, TextInput, View } from "react-native";
import type { ReviewFilter } from "../shared/contracts";
import { filtersSchema, timeWindowOptions, type Filters } from "../shared/filters";
import type { Tokens } from "./design";
import { OwnerPicker } from "./owner-picker";
import { ActionButton, Callout, FieldLabel, FilterChip, Interactive } from "./ui";

export const reviewChoices: { id: ReviewFilter; label: string; short: string }[] = [
  { id: "all", label: "All my reviews", short: "All" }, { id: "awaiting", label: "Awaiting my review", short: "Awaiting" },
  { id: "reviewed", label: "Previously reviewed", short: "Reviewed" }, { id: "outdated", label: "New commits since review", short: "New commits" },
];
type Facet = "show" | "owners" | "window";

/**
 * The list's controls. Search sits on its own line; every filter is a facet on the bar below,
 * opening one panel at a time, and whatever is active shows as a removable chip. Owners and the
 * time window are saved on this host and apply to both lists; owners are applied together, the
 * rest as soon as they are chosen.
 */
export function ListControls({ t, settings, showReviewFilter, reviewFilter, onReviewFilter, search, onSearch, searchSummary }: {
  t: Tokens; settings: SettingsState<typeof filtersSchema>;
  showReviewFilter: boolean; reviewFilter: ReviewFilter; onReviewFilter: (value: ReviewFilter) => void;
  search: string; onSearch: (value: string) => void; searchSummary: string;
}) {
  const c = t.colors;
  const [open, setOpen] = useState<Facet | null>(null);
  const [owners, setOwners] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const ready = settings.status === "ready" ? settings : null;
  const values = ready?.values;
  const disabled = !ready || settings.saving;
  const toggle = (facet: Facet) => { setOpen(open === facet ? null : facet); setOwners(null); setError(null); };

  // Each change is saved against the latest revision with the other saved values kept as they are.
  const apply = async (patch: Partial<Filters>) => {
    if (!ready) return false;
    setError(null);
    const parsed = filtersSchema.safeParse({ ...ready.values, ...patch });
    if (!parsed.success) { setError(parsed.error.issues[0].message); return false; }
    return settings.save(parsed.data, ready.revision);
  };
  const windowLabel = values && values.days !== null ? `${values.dateField === "created" ? "Created" : "Updated"} ${values.days}d` : undefined;
  const ownersDraft = owners ?? values?.owners ?? [];
  const ownersChanged = Boolean(values && owners && owners.join("\n") !== values.owners.join("\n"));
  const chips = Boolean((showReviewFilter && reviewFilter !== "all") || values?.owners.length || values?.days !== null && values?.days !== undefined);

  return <View style={{ gap: 10 }}>
    <View style={{ ...t.input, paddingVertical: 0, flexDirection: "row", alignItems: "center", gap: 8, ...(searchFocused ? t.focusRing : {}) }}>
      <Icon name="Search" size={14} color={c.foregroundMuted} />
      <TextInput accessibilityLabel="Search pull requests on this page" placeholder={t.compact ? "Search this page…" : "Search this page: title, repository, @author or #number"}
        placeholderTextColor={c.foregroundMuted} value={search} onChangeText={onSearch} autoCapitalize="none" autoCorrect={false}
        onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)}
        style={{ flex: 1, minWidth: 0, minHeight: t.touchTarget, paddingVertical: 8, color: c.foreground, fontSize: t.input.fontSize }} />
      {!!search && <Interactive t={t} accessibilityRole="button" accessibilityLabel="Clear page search" onPress={() => onSearch("")} style={{ alignItems: "center", justifyContent: "center" }}><Icon name="X" size={14} color={c.foregroundMuted} /></Interactive>}
    </View>

    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
      {showReviewFilter && <ActionButton t={t} size="sm" icon="Eye" chosen={open === "show"} onPress={() => toggle("show")}
        title={`Show${reviewFilter === "all" ? "" : ` · ${reviewChoices.find((item) => item.id === reviewFilter)?.short}`}`} />}
      <ActionButton t={t} size="sm" icon="Building2" chosen={open === "owners"} disabled={!ready} onPress={() => toggle("owners")}
        title={`Owners${values?.owners.length ? ` · ${values.owners.length === 1 ? values.owners[0] : values.owners.length}` : ""}`} />
      <ActionButton t={t} size="sm" icon="CalendarRange" chosen={open === "window"} disabled={!ready} onPress={() => toggle("window")}
        title={`Window${windowLabel ? ` · ${windowLabel}` : ""}`} />
      {settings.status === "loading" && <Text style={t.cap}>Loading filters…</Text>}
      <View style={{ flex: 1 }} />
      <Text accessibilityLiveRegion="polite" style={t.cap}>{searchSummary}</Text>
    </View>

    {(settings.status === "error" || settings.status === "invalid") && <Callout t={t} tone="danger" message={settings.error} action={<View style={{ flexDirection: "row", gap: 6 }}>
      <ActionButton t={t} size="sm" title="Retry" icon="RefreshCw" disabled={settings.saving} onPress={() => void settings.reload()} />
      {settings.status === "invalid" && <ActionButton t={t} size="sm" title="Reset" icon="RotateCcw" disabled={settings.saving} onPress={() => void settings.reset()} />}
    </View>} />}
    {settings.saveError && <Callout t={t} tone="danger" message={settings.saveError} action={<ActionButton t={t} size="sm" title="Reload" icon="RefreshCw" disabled={settings.saving} onPress={() => void settings.reload()} />} />}

    {open && <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: t.radius.md, padding: 12, gap: 12, backgroundColor: c.surface1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={t.cap}>{{ show: "Show reviews", owners: "Organizations or users", window: "Time window" }[open]}</Text>
        <Interactive t={t} accessibilityRole="button" accessibilityLabel="Close filter panel" onPress={() => toggle(open)} style={({ pressed }) => ({ minHeight: 24, alignItems: "flex-end", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Icon name="X" size={13} color={c.foregroundMuted} />
        </Interactive>
      </View>
      {open === "show" && <View accessibilityRole="radiogroup" accessibilityLabel="Show reviews" style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {reviewChoices.map((choice) => <ActionButton key={choice.id} t={t} size="sm" title={choice.label} chosen={reviewFilter === choice.id} onPress={() => onReviewFilter(choice.id)} />)}
      </View>}
      {open === "owners" && <>
        <OwnerPicker t={t} selected={ownersDraft} onChange={setOwners} disabled={disabled} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          <ActionButton t={t} size="sm" title={settings.saving ? "Saving…" : "Apply owners"} icon="Check" chosen={ownersChanged} disabled={disabled || !ownersChanged}
            onPress={() => void apply({ owners: ownersDraft }).then((saved) => { if (saved) { setOwners(null); setOpen(null); } })} />
          {ownersChanged && <ActionButton t={t} size="sm" title="Discard" icon="Undo2" disabled={disabled} onPress={() => setOwners(null)} />}
        </View>
      </>}
      {open === "window" && values && <>
        <FieldLabel title="Date" t={t} />
        <View accessibilityRole="radiogroup" accessibilityLabel="Date field" style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          <ActionButton t={t} size="sm" title="Updated" icon="RefreshCw" chosen={values.dateField === "updated"} disabled={disabled} onPress={() => void apply({ dateField: "updated" })} />
          <ActionButton t={t} size="sm" title="Created" icon="Calendar" chosen={values.dateField === "created"} disabled={disabled} onPress={() => void apply({ dateField: "created" })} />
        </View>
        <FieldLabel title="Within" t={t} />
        <View accessibilityRole="radiogroup" accessibilityLabel="Time window" style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {timeWindowOptions(values.days).map((option) => <ActionButton key={option.days ?? "any"} t={t} size="sm" title={option.label}
            chosen={values.days === option.days} disabled={disabled} onPress={() => void apply({ days: option.days })} />)}
        </View>
      </>}
      {error && <Text accessibilityRole="alert" style={{ ...t.muted, color: c.statusDanger }}>{error}</Text>}
      <Text style={t.muted}>{open === "show" ? "Applies to My reviews." : "Saved on this Paseo host. Applies to both pull request lists."}</Text>
    </View>}

    {chips && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5 }}>
      {showReviewFilter && reviewFilter !== "all" && <FilterChip t={t} icon="Eye" label={reviewChoices.find((item) => item.id === reviewFilter)?.label ?? reviewFilter} onRemove={() => onReviewFilter("all")} />}
      {values?.owners.map((owner) => <FilterChip key={owner} t={t} icon="Building2" label={owner} disabled={disabled} onRemove={() => void apply({ owners: values.owners.filter((item) => item !== owner) })} />)}
      {values && values.days !== null && <FilterChip t={t} icon="CalendarRange" label={`${values.dateField === "created" ? "Created" : "Updated"} in the last ${values.days} ${values.days === 1 ? "day" : "days"}`} disabled={disabled} onRemove={() => void apply({ days: null })} />}
      <Interactive t={t} accessibilityRole="button" accessibilityLabel="Clear all filters" disabled={disabled && !(showReviewFilter && reviewFilter !== "all")}
        onPress={() => { onReviewFilter("all"); if (values && (values.owners.length || values.days !== null)) void apply({ owners: [], days: null, dateField: "updated" }); }}
        style={({ pressed }) => ({ paddingHorizontal: 6, minHeight: 26, minWidth: 0, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ ...t.cap, textDecorationLine: "underline" }}>Clear all</Text>
      </Interactive>
    </View>}
  </View>;
}
