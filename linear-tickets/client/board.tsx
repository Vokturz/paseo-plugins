import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { Issue } from "../shared/contracts";
import type { Tokens } from "./design";
import { boardColumns } from "./board-columns";
import { cycleName } from "./cycles";
import { dueTone, formatShortDate } from "./issue-list";
import { issueLabelChips } from "./label-tools";
import { Button, LabelChip, PriorityMark, StatusMark, Tag } from "./ui";

/** A column per workflow status, in the list's sort order, as a horizontally scrolling board. */
export function TicketBoard({ t, issues, countsByName, onOpen, onLoadAll, canLoadMore, disabled }: {
  t: Tokens; issues: Issue[]; countsByName: Record<string, number> | null; onOpen: (issue: Issue) => void;
  onLoadAll: () => void; canLoadMore: boolean; disabled: boolean;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const colors = t.colors;
  const columns = boardColumns(issues, countsByName);
  const width = t.compact ? 264 : 288;
  return <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator contentContainerStyle={{ gap: 12, paddingBottom: 8, alignItems: "flex-start" }}>
    {columns.map((column) => {
      const missing = column.total - column.issues.length;
      return <View key={column.name} accessibilityLabel={`${column.name}, ${column.total} tickets`} style={{ width, gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7, paddingBottom: 7, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <StatusMark status={column.name} statusType={column.statusType} t={t} />
          <Text numberOfLines={1} style={{ ...t.cap, color: colors.foreground, flexShrink: 1 }}>{column.name}</Text>
          <Text style={t.num}>{column.total}</Text>
        </View>
        {column.issues.map((issue) => {
          const chips = issueLabelChips(issue);
          const customers = (issue.customers ?? []).map((customer) => customer.name);
          const active = hovered === issue.id;
          const due = dueTone(issue.dueDate);
          return <Pressable key={issue.id} accessibilityRole="button" accessibilityLabel={`View ${issue.identifier}: ${issue.title}`} disabled={disabled} onPress={() => onOpen(issue)}
            onHoverIn={() => setHovered(issue.id)} onHoverOut={() => setHovered(null)}
            style={({ pressed }) => ({ gap: 7, padding: 10, borderRadius: t.radius.md, borderWidth: 1, borderColor: active ? colors.foregroundMuted : colors.border, backgroundColor: pressed || active ? colors.surface1 : colors.surface0 })}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
              <PriorityMark priority={issue.priority} t={t} />
              <Text style={t.num}>{issue.identifier}</Text>
              <View style={{ flex: 1 }} />
              {issue.dueDate && <Text style={{ ...t.num, color: due === "overdue" ? colors.statusDanger : due === "soon" ? colors.statusWarning : colors.foregroundMuted }}>Due {formatShortDate(issue.dueDate)}</Text>}
            </View>
            <Text numberOfLines={3} style={{ ...t.strong, fontSize: 13 }}>{issue.title}</Text>
            {(!!issue.project || !!issue.cycle || !!issue.estimate || !!chips.length || !!customers.length) && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
              {!!issue.cycle && <Tag icon="RefreshCcwDot" label={cycleName(issue.cycle)} t={t} />}
              {!!issue.project && <Tag icon="Folder" label={issue.project} t={t} />}
              {!!issue.estimate && <Tag label={`${issue.estimate} pts`} t={t} />}
              {chips.map((chip) => <LabelChip key={chip.label} label={chip.label} color={chip.color} t={t} />)}
              {!!customers.length && <LabelChip label={customers.join(", ")} icon="Building2" t={t} />}
            </View>}
            {(issue.blockingCount > 0 || issue.blockedByCount > 0) && <View style={{ flexDirection: "row", gap: 4 }}>
              {issue.blockedByCount > 0 && <Tag icon="Lock" label={`Blocked by ${issue.blockedByCount}`} color={colors.statusWarning} t={t} />}
              {issue.blockingCount > 0 && <Tag icon="Flag" label={`Blocks ${issue.blockingCount}`} t={t} />}
            </View>}
          </Pressable>;
        })}
        {missing > 0 && <View style={{ gap: 6, padding: 10, borderRadius: t.radius.md, borderWidth: 1, borderStyle: "dashed", borderColor: colors.border }}>
          <Text style={t.muted}>{missing} more not loaded yet.</Text>
          {canLoadMore && <Button title="Load all tickets" icon="Layers" size="sm" onPress={onLoadAll} />}
        </View>}
        {!column.issues.length && missing <= 0 && <Text style={{ ...t.muted, paddingHorizontal: 2 }}>No tickets.</Text>}
      </View>;
    })}
  </ScrollView>;
}
