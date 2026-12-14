import type { PluginAgentPanelProps } from "@getpaseo/plugin/client";
import { useAgent } from "@getpaseo/plugin/client";
import { Linking, Text, View } from "react-native";
import { tokensFor } from "./design";
import { openExternalUrl } from "./open-link";
import { BrandMark, Button, Callout, SurfaceProvider } from "./ui";
import { linearAgentReference } from "./agent-reference";

export function AgentLinearTicketPanel({ agentId, theme, layout }: PluginAgentPanelProps) {
  const labels = useAgent(agentId, (agent) => agent.labels);
  const reference = linearAgentReference(labels);
  const t = tokensFor(theme, layout);

  return <SurfaceProvider t={t} busy={false}><View style={{ ...t.card, margin: layout.compact ? 12 : 16, gap: 14 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: t.colors.border }}>
      <BrandMark brand="linear" label="Linear" theme={theme} size={16} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={t.cap}>Linear · Ticket</Text>
        <Text style={t.muted}>The ticket linked when this agent was created.</Text>
      </View>
    </View>
    {reference ? <>
      <Text selectable style={{ ...t.num, color: t.colors.foreground, fontSize: 13, fontWeight: "600" }}>{reference.identifier}</Text>
      <Button title="Open ticket in Linear" icon="ExternalLink" primary stretch
        onPress={() => void openExternalUrl(reference.url, { platform: layout.platform, linking: Linking })} />
    </> : <Callout t={t} tone="info" message="This agent was not created from a Linear ticket." />}
  </View></SurfaceProvider>;
}
