import { Interactive, Tag } from "./ui";
import type { PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { openExternalUrl } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/react-native";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import type { z } from "zod";
import type { reviewIntroCardSchema } from "../shared/review-intro";
import { tokensFor } from "./design";

export function ReviewIntroCard({ item, theme, layout }: PluginTimelineItemProps<z.infer<typeof reviewIntroCardSchema>>) {
  const { intro, message } = item.data;
  const [expanded, setExpanded] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const t = tokensFor(theme, layout), c = t.colors;
  return <View style={{ alignSelf: "stretch", borderWidth: 1, borderColor: c.border, borderRadius: t.radius.md,
    padding: layout.compact ? 12 : 14, gap: 10, backgroundColor: c.surface1 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
      <Icon name="GitPullRequest" size={13} color={c.foregroundMuted} />
      <Text style={{ ...t.cap, flex: 1 }}>GitHub · Code review</Text>
      <Tag t={t} icon={intro.reviewOnly ? "PencilLine" : "Eye"} color={intro.reviewOnly ? c.statusWarning : undefined} label={intro.reviewOnly ? "Review only · draft" : "PR review"} />
    </View>
    <Interactive t={t} accessibilityRole="link" accessibilityLabel={`Open ${intro.repository} #${intro.number}: ${intro.title}`}
      onPress={() => { setLinkError(null); void openExternalUrl(intro.url).catch(() => setLinkError("Could not open the pull request. Try again.")); }} style={{ gap: 5 }}>
      <Text style={{ color: c.foreground, fontSize: layout.compact ? 15 : 16, fontWeight: "600", lineHeight: 22 }}>{intro.title}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Text style={{ ...t.num, color: c.foreground, flexShrink: 1, textDecorationLine: "underline" }}>{intro.repository} #{intro.number}</Text>
        <Icon name="ExternalLink" size={11} color={c.foregroundMuted} />
      </View>
    </Interactive>
    <View style={{ gap: 6, paddingVertical: 8, paddingHorizontal: 10, borderRadius: t.radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface0 }}>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 7 }}>
        <Icon name="GitBranch" size={13} color={c.foregroundMuted} />
        <Text selectable style={{ ...t.mono, flexShrink: 1 }}>{intro.headRef}</Text>
        <Icon name="ArrowRight" size={12} color={c.foregroundMuted} />
        <Text selectable style={{ ...t.mono, flexShrink: 1 }}>{intro.baseRef}</Text>
      </View>
      <Text style={t.num}>isolated worktree · head {intro.headSha.slice(0, 8)} · base {intro.baseSha.slice(0, 8)}</Text>
    </View>
    {intro.focus && <View style={{ gap: 4, borderLeftWidth: 2, borderLeftColor: c.foreground, paddingLeft: 10 }}>
      <Text style={t.cap}>Additional focus</Text>
      <Text style={t.body}>{intro.focus}</Text>
    </View>}
    <Text style={t.muted}>{intro.reviewOnly ? "Findings stay in the agent conversation. This run does not publish to GitHub." : "Uses your saved reviewer instructions. Publication follows your review prompt."}</Text>
    <Interactive t={t} accessibilityRole="button" accessibilityLabel={expanded ? "Hide full launch message" : "Show full launch message"}
      accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: t.touchTarget, alignSelf: "flex-start" }}>
      <Icon name={expanded ? "ChevronUp" : "ChevronDown"} size={12} color={c.foregroundMuted} />
      <Text style={t.cap}>{expanded ? "Hide full launch message" : "Full instructions and context"}</Text>
    </Interactive>
    {expanded && <ScrollView nestedScrollEnabled style={{ maxHeight: 360, backgroundColor: c.surface0, borderRadius: t.radius.sm, borderWidth: 1, borderColor: c.border }} contentContainerStyle={{ padding: 10 }}>
      <Text selectable style={{ ...t.mono, lineHeight: 19 }}>{message}</Text>
    </ScrollView>}
    {linkError && <Text accessibilityRole="alert" style={{ ...t.muted, color: c.statusDanger }}>{linkError}</Text>}
  </View>;
}
