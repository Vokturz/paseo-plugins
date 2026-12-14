import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Icon } from "@getpaseo/plugin/client/react-native";
import type { CycleChoice, LabelRef, ListFilter } from "../shared/contracts";
import { ChoicePicker } from "./choice-picker";
import { cycleFilterLabel, cycleName, cycleRange, cyclesByTeam, RELATIVE_CYCLE_OPTIONS, toggleCycle } from "./cycles";
import type { Tokens } from "./design";
import type { DependencyFilter, SortDirection, SortField } from "./issue-list";
import { labelFilterOptions, labelGroupNames, labelRefDisplay, labelRefKey, toggleCustomer, toggleLabel, toggleMissingGroup, type WorkspaceLabel } from "./label-tools";
import { Button, Callout, FieldLabel, LabelChip, Segmented, StatusMark } from "./ui";

export type CustomerChoice = { id: string; name: string; tier: string };
const ANY_CUSTOMER = "__any__";
type Facet = "cycle" | "labels" | "customers" | "dependency" | "sort";

const SORT_FIELDS: { value: SortField; label: string; icon: string }[] = [
  { value: "updatedAt", label: "Updated", icon: "Clock" }, { value: "createdAt", label: "Created", icon: "Calendar" },
  { value: "dueDate", label: "Due", icon: "CalendarClock" }, { value: "priority", label: "Priority", icon: "Flag" },
];
const DEPENDENCY_LABELS: Record<DependencyFilter, string> = { all: "All", blocking: "Blocking others", blocked: "Blocked" };

export function sortDirectionLabels(field: SortField): Record<SortDirection, string> {
  if (field === "dueDate") return { newest: "Latest", oldest: "Soonest" };
  if (field === "priority") return { newest: "Highest", oldest: "Lowest" };
  return { newest: "Newest", oldest: "Oldest" };
}

/**
 * The ticket list's controls. Search and layout sit on one line; every filter is a facet on the
 * bar below, opening one panel at a time, and whatever is active shows as a removable chip.
 * Status is a strip of counts, since it doubles as the list's summary. Label, customer and cycle
 * filters go back to Linear as server-side filters.
 */
export function ListToolbar(props: {
  t: Tokens; disabled: boolean;
  query: string; onQuery: (value: string) => void;
  layoutMode: "list" | "board"; onLayout: (value: "list" | "board") => void;
  filter: ListFilter; onFilter: (next: ListFilter) => void;
  status: string | null; onStatus: (value: string | null) => void;
  statuses: [string, number][]; statusTypeFor: (name: string) => string; allCount: string;
  dependency: DependencyFilter; onDependency: (value: DependencyFilter) => void;
  sortField: SortField; sortDirection: SortDirection; onSortField: (value: SortField) => void; onSortDirection: (value: SortDirection) => void;
  labels: WorkspaceLabel[]; labelsError: string | null; onRetryLabels: () => void;
  quickLabels: { ref: LabelRef; color?: string; count: number }[];
  customers: CustomerChoice[]; customersAvailable: boolean;
  cycles: CycleChoice[]; cyclesError: string | null; onRetryCycles: () => void;
  onClear: () => void;
}) {
  const { t, filter, onFilter, disabled } = props;
  const c = t.colors;
  const [open, setOpen] = useState<Facet | null>(null);
  const toggle = (facet: Facet) => setOpen(open === facet ? null : facet);
  const cycles = filter.cycles ?? [];
  const labelCount = filter.labels.length + filter.missingGroups.length;
  const customerCount = filter.customerIds.length + (filter.anyCustomer ? 1 : 0);
  const customerName = (id: string) => props.customers.find((customer) => customer.id === id)?.name ?? "Customer";
  const directions = sortDirectionLabels(props.sortField);
  const anyActive = Boolean(props.status || props.query || props.dependency !== "all" || labelCount || customerCount || cycles.length);
  const facetTitle = (name: string, value?: string) => value ? `${name} · ${value}` : name;

  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      <View style={{ ...t.input, paddingVertical: 0, flexDirection: "row", alignItems: "center", gap: 8, flex: 1, minWidth: 220 }}>
        <Icon name="Search" size={14} color={c.foregroundMuted} />
        <TextInput accessibilityLabel="Search tickets" value={props.query} onChangeText={props.onQuery} placeholder={t.compact ? "Search tickets…" : "Search loaded tickets and all of Linear…"} placeholderTextColor={c.foregroundMuted}
          style={{ color: c.foreground, paddingVertical: 8, fontSize: t.input.fontSize, flex: 1, minWidth: 0 }} />
        {!!props.query && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => props.onQuery("")}
          style={({ pressed }) => ({ minWidth: t.touchTarget, minHeight: t.touchTarget, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Icon name="X" size={14} color={c.foregroundMuted} />
        </Pressable>}
      </View>
      <Segmented t={t} label="Layout" value={props.layoutMode} disabled={disabled} onChange={props.onLayout}
        options={[{ value: "list" as const, label: "List", icon: "List" }, { value: "board" as const, label: "Board", icon: "Columns3" }]} />
    </View>

    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
      <Button size="sm" icon="RefreshCcwDot" title={facetTitle("Cycle", cycles.length === 1 ? shortCycle(cycles[0], props.cycles) : cycles.length ? String(cycles.length) : undefined)} chosen={open === "cycle"} onPress={() => toggle("cycle")} />
      <Button size="sm" icon="Tag" title={facetTitle("Labels", labelCount ? String(labelCount) : undefined)} chosen={open === "labels"} onPress={() => toggle("labels")} />
      {props.customersAvailable && <Button size="sm" icon="Building2" title={facetTitle("Customer", customerCount ? (filter.anyCustomer ? "Any" : String(customerCount)) : undefined)} chosen={open === "customers"} onPress={() => toggle("customers")} />}
      <Button size="sm" icon="GitBranch" title={facetTitle("Depends", props.dependency === "all" ? undefined : props.dependency === "blocking" ? "Blocking" : "Blocked")} chosen={open === "dependency"} onPress={() => toggle("dependency")} />
      <View style={{ flex: 1 }} />
      <Button size="sm" icon={props.sortDirection === "newest" ? "ArrowDown" : "ArrowUp"} title={`Sort · ${SORT_FIELDS.find((item) => item.value === props.sortField)?.label} · ${directions[props.sortDirection]}`} chosen={open === "sort"} onPress={() => toggle("sort")} />
    </View>

    {open && <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: t.radius.md, padding: 12, gap: 12, backgroundColor: c.surface1 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={t.cap}>{{ cycle: "Cycle", labels: "Labels", customers: "Customers", dependency: "Dependencies", sort: "Sort" }[open]}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close filter panel" onPress={() => setOpen(null)}
          style={({ pressed }) => ({ minWidth: t.touchTarget, minHeight: 24, alignItems: "flex-end", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Icon name="X" size={13} color={c.foregroundMuted} />
        </Pressable>
      </View>
      {open === "cycle" && <CyclePanel t={t} filter={filter} onFilter={onFilter} cycles={props.cycles} error={props.cyclesError} onRetry={props.onRetryCycles} disabled={disabled} />}
      {open === "labels" && <LabelsPanel t={t} filter={filter} onFilter={onFilter} labels={props.labels} error={props.labelsError} onRetry={props.onRetryLabels} quick={props.quickLabels} disabled={disabled} />}
      {open === "customers" && <CustomersPanel t={t} filter={filter} onFilter={onFilter} customers={props.customers} disabled={disabled} />}
      {open === "dependency" && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Button size="sm" title="All" chosen={props.dependency === "all"} onPress={() => props.onDependency("all")} />
        <Button size="sm" title="Blocking others" icon="Flag" chosen={props.dependency === "blocking"} onPress={() => props.onDependency(props.dependency === "blocking" ? "all" : "blocking")} />
        <Button size="sm" title="Blocked" icon="Lock" chosen={props.dependency === "blocked"} onPress={() => props.onDependency(props.dependency === "blocked" ? "all" : "blocked")} />
      </View>}
      {open === "sort" && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <Segmented t={t} label="Sort field" value={props.sortField} onChange={props.onSortField} options={SORT_FIELDS} />
        <Segmented t={t} label="Sort direction" value={props.sortDirection} onChange={props.onSortDirection}
          options={[{ value: "newest" as SortDirection, label: directions.newest, icon: "ArrowDown" }, { value: "oldest" as SortDirection, label: directions.oldest, icon: "ArrowUp" }]} />
      </View>}
    </View>}

    {anyActive && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5 }}>
      {cycles.map((value) => <LabelChip key={`cycle:${value}`} icon="RefreshCcwDot" label={cycleFilterLabel(value, props.cycles)} t={t} onRemove={disabled ? undefined : () => onFilter(toggleCycle(filter, value))} />)}
      {filter.labels.map((ref) => <LabelChip key={labelRefKey(ref)} label={labelRefDisplay(ref)} color={props.quickLabels.find((item) => labelRefKey(item.ref) === labelRefKey(ref))?.color} t={t} onRemove={disabled ? undefined : () => onFilter(toggleLabel(filter, ref))} />)}
      {filter.missingGroups.map((group) => <LabelChip key={`missing:${group}`} icon="CircleDashed" label={`No ${group}`} t={t} onRemove={disabled ? undefined : () => onFilter(toggleMissingGroup(filter, group))} />)}
      {filter.anyCustomer && <LabelChip icon="Building2" label="Any customer" t={t} onRemove={disabled ? undefined : () => onFilter({ ...filter, anyCustomer: false })} />}
      {filter.customerIds.map((id) => <LabelChip key={id} icon="Building2" label={customerName(id)} t={t} onRemove={disabled ? undefined : () => onFilter(toggleCustomer(filter, id))} />)}
      {props.dependency !== "all" && <LabelChip icon={props.dependency === "blocked" ? "Lock" : "Flag"} label={DEPENDENCY_LABELS[props.dependency]} t={t} onRemove={disabled ? undefined : () => props.onDependency("all")} />}
      {props.status && <LabelChip icon="ListFilter" label={props.status} t={t} onRemove={disabled ? undefined : () => props.onStatus(null)} />}
      <Pressable accessibilityRole="button" accessibilityLabel="Clear all filters" disabled={disabled} onPress={props.onClear}
        style={({ pressed }) => ({ paddingHorizontal: 6, minHeight: 26, justifyContent: "center", opacity: disabled ? 0.4 : pressed ? 0.6 : 1 })}>
        <Text style={{ ...t.cap, textDecorationLine: "underline" }}>Clear all</Text>
      </Pressable>
    </View>}

    {props.layoutMode === "list" && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ borderBottomWidth: 1, borderBottomColor: c.border }} contentContainerStyle={{ gap: 2 }}>
      <StatusCell t={t} label="All" count={props.allCount} chosen={props.status === null} onPress={() => props.onStatus(null)} disabled={disabled} />
      {props.statuses.map(([name, count]) => <StatusCell key={name} t={t} label={name} count={String(count)} chosen={props.status === name} disabled={disabled}
        mark={<StatusMark status={name} statusType={props.statusTypeFor(name)} t={t} />} onPress={() => props.onStatus(props.status === name ? null : name)} />)}
    </ScrollView>}
  </View>;
}

function shortCycle(value: string, choices: CycleChoice[]) {
  const relative = RELATIVE_CYCLE_OPTIONS.find((option) => option.value === value);
  if (relative) return relative.short;
  const cycle = choices.find((item) => item.id === value);
  return cycle ? cycleName(cycle) : "1";
}

// A tab-like cell: the chosen status is underlined in ink, its count in tabular figures.
function StatusCell({ t, label, count, chosen, mark, onPress, disabled }: { t: Tokens; label: string; count: string; chosen: boolean; mark?: ReactNode; onPress: () => void; disabled: boolean }) {
  const [hovered, setHovered] = useState(false);
  const c = t.colors;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Status ${label}, ${count} tickets`} accessibilityState={{ selected: chosen, disabled }} aria-pressed={chosen} disabled={disabled} onPress={onPress}
    onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}
    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 10, minHeight: t.touchTarget + 2, marginBottom: -1,
      borderBottomWidth: 2, borderBottomColor: chosen ? c.foreground : hovered ? c.border : "transparent", opacity: disabled ? 0.5 : pressed ? 0.7 : 1 })}>
    {mark}
    <Text numberOfLines={1} style={{ ...t.cap, color: chosen ? c.foreground : c.foregroundMuted, fontWeight: chosen ? "700" : "600" }}>{label}</Text>
    <Text style={{ ...t.num, color: chosen ? c.foreground : c.foregroundMuted }}>{count}</Text>
  </Pressable>;
}

function CyclePanel({ t, filter, onFilter, cycles, error, onRetry, disabled }: { t: Tokens; filter: ListFilter; onFilter: (next: ListFilter) => void; cycles: CycleChoice[]; error: string | null; onRetry: () => void; disabled: boolean }) {
  const chosen = new Set(filter.cycles ?? []);
  const groups = cyclesByTeam(cycles);
  return <View style={{ gap: 12 }}>
    <View style={{ gap: 6 }}>
      <FieldLabel title="Relative" hint="each team's own cycles" t={t} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {RELATIVE_CYCLE_OPTIONS.map((option) => <Button key={option.value} size="sm" title={option.label} icon={option.value === "none" ? "CircleDashed" : undefined} chosen={chosen.has(option.value)} disabled={disabled} onPress={() => onFilter(toggleCycle(filter, option.value))} />)}
      </View>
    </View>
    {error && <Callout t={t} tone="danger" message={`Cycles could not be loaded: ${error}`} action={<Button title="Retry" icon="RefreshCw" size="sm" onPress={onRetry} />} />}
    {groups.map(({ team, cycles: teamCycles }) => <View key={team} style={{ gap: 6 }}>
      <FieldLabel title={team} t={t} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {teamCycles.map((cycle) => {
          const when = cycle.isActive ? "Now" : cycle.isNext ? "Next" : cycle.isPrevious ? "Last" : "";
          return <Button key={cycle.id} size="sm" chosen={chosen.has(cycle.id)} disabled={disabled} onPress={() => onFilter(toggleCycle(filter, cycle.id))}
            title={[cycleName(cycle), cycleRange(cycle), when].filter(Boolean).join(" · ")} />;
        })}
      </View>
    </View>)}
    {!groups.length && !error && <Text style={t.muted}>None of your teams has recent or upcoming cycles. The relative choices still apply as cycles are added.</Text>}
    <Text style={t.muted}>Cycles you pick are alternatives: a ticket in any of them is shown.</Text>
  </View>;
}

function LabelsPanel({ t, filter, onFilter, labels, error, onRetry, quick, disabled }: { t: Tokens; filter: ListFilter; onFilter: (next: ListFilter) => void; labels: WorkspaceLabel[]; error: string | null; onRetry: () => void; quick: { ref: LabelRef; color?: string; count: number }[]; disabled: boolean }) {
  const chosenLabels = new Set(filter.labels.map(labelRefKey));
  const labelOptions = labelFilterOptions(labels).filter((option) => !chosenLabels.has(option.id));
  const groups = labelGroupNames(labels);
  return <View style={{ gap: 12 }}>
    {error && <Callout t={t} tone="danger" message={`Labels could not be loaded: ${error}`} action={<Button title="Retry" icon="RefreshCw" size="sm" onPress={onRetry} />} />}
    {!!quick.length && <View style={{ gap: 6 }}>
      <FieldLabel title="Common in your tickets" t={t} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {quick.map(({ ref, color, count }) => <Button key={labelRefKey(ref)} size="sm" title={count ? `${labelRefDisplay(ref)} · ${count}` : labelRefDisplay(ref)} chosen={chosenLabels.has(labelRefKey(ref))} disabled={disabled}
          leading={<View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color ?? t.colors.foregroundMuted }} />}
          onPress={() => onFilter(toggleLabel(filter, ref))} />)}
      </View>
    </View>}
    <View style={{ gap: 6 }}>
      <FieldLabel title="Any label" hint="labels in one group are alternatives; different groups must all match" t={t} />
      <ChoicePicker label="Labels" icon="Tag" placeholder={labels.length ? "Add a label filter…" : "No labels loaded"} value="" t={t} disabled={disabled || !labelOptions.length}
        options={labelOptions.map(({ id, label, description }) => ({ id, label, description }))}
        onChange={(id) => { const option = labelOptions.find((item) => item.id === id); if (option) onFilter(toggleLabel(filter, option.ref)); }} />
    </View>
    {!!groups.length && <View style={{ gap: 6 }}>
      <FieldLabel title="Missing a label from" hint="tickets nobody has categorised yet" t={t} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {groups.map((group) => <Button key={group} size="sm" icon="CircleDashed" title={`No ${group}`} chosen={filter.missingGroups.includes(group)} disabled={disabled}
          onPress={() => onFilter(toggleMissingGroup(filter, group))} />)}
      </View>
    </View>}
  </View>;
}

function CustomersPanel({ t, filter, onFilter, customers, disabled }: { t: Tokens; filter: ListFilter; onFilter: (next: ListFilter) => void; customers: CustomerChoice[]; disabled: boolean }) {
  return <View style={{ gap: 8 }}>
    <FieldLabel title="Tickets with a customer request" t={t} />
    <ChoicePicker label="Customers" icon="Building2" placeholder="Add a customer filter…" value="" t={t} disabled={disabled}
      options={[
        ...(filter.anyCustomer ? [] : [{ id: ANY_CUSTOMER, label: "Any customer", description: "Tickets with at least one customer request" }]),
        ...customers.filter((customer) => !filter.customerIds.includes(customer.id)).map((customer) => ({ id: customer.id, label: customer.name, description: customer.tier || undefined })),
      ]}
      onChange={(id) => onFilter(id === ANY_CUSTOMER ? { ...filter, anyCustomer: true, customerIds: [] } : toggleCustomer(filter, id))} />
    {!customers.length && <Text style={t.muted}>No customers in this workspace yet.</Text>}
  </View>;
}
