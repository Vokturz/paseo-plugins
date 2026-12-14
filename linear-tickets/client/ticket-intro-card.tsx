import type { PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { Icon } from "@getpaseo/plugin/client/react-native";
import type { z } from "zod";
import type { ticketIntroCardSchema } from "../shared/ticket-intro";
import { tokensFor } from "./design";
import { openExternalUrl } from "./open-link";
import { ActionButton, BrandMark, Callout, Disclosure, PriorityMark, StatusBadge, Tag } from "./ui";

export function TicketIntroCard({ item, theme, layout }: PluginTimelineItemProps<z.infer<typeof ticketIntroCardSchema>>) {
  const { intro, message } = item.data;
  const [linkError, setLinkError] = useState<string | null>(null);
  const t = tokensFor(theme, layout);
  const c = t.colors;
  return <View style={{ ...t.card, alignSelf: "stretch", gap: 12 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.border }}>
      <BrandMark brand="linear" label="Linear" theme={theme} size={14} />
      <Text style={{ ...t.cap, flex: 1 }}>Linear · Ticket agent</Text>
      <Text selectable style={{ ...t.num, color: c.foreground, fontWeight: "600" }}>{intro.identifier}</Text>
    </View>
    <View style={{ gap: 8 }}>
      <Text selectable style={t.cardTitle}>{intro.title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <StatusBadge status={intro.status} statusType={intro.statusType} t={t} />
        <PriorityMark priority={intro.priority} t={t} showLabel />
        {!!intro.project && <Tag icon="Folder" label={intro.project} t={t} />}
        {!!intro.team && <Tag icon="Users" label={intro.team} t={t} />}
      </View>
    </View>
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
      <Icon name={intro.linearAccess ? "KeyRound" : "Lock"} size={13} color={c.foregroundMuted} />
      <Text style={{ ...t.muted, flex: 1 }}>{intro.linearAccess ? "Linear tools enabled: the agent can comment, update status, and attach links to this ticket." : "Linear access disabled: the agent was told to leave Linear unchanged unless you ask."}</Text>
    </View>
    {!!intro.focus && <View style={{ gap: 4 }}><Text style={t.cap}>Additional direction</Text><Text style={t.body}>{intro.focus}</Text></View>}
    <ActionButton t={t} title="Open ticket in Linear" icon="ExternalLink" size="sm" onPress={() => {
      setLinkError(null);
      void openExternalUrl(intro.url, { platform: layout.platform, linking: Linking }).catch(() => setLinkError("Could not open the ticket. Try again."));
    }} />
    {linkError && <Callout t={t} tone="danger" message={linkError} />}
    <Disclosure title="Full instructions and context" t={t}>
      <ScrollView nestedScrollEnabled style={{ maxHeight: 360, backgroundColor: c.surface1, borderRadius: t.radius.md, borderWidth: 1, borderColor: c.border }} contentContainerStyle={{ padding: 12 }}>
        <Text selectable style={t.mono}>{message}</Text>
      </ScrollView>
    </Disclosure>
  </View>;
}
