import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import { openExternalUrl } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/react-native";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { MAX_REVIEW_INSTRUCTIONS_LENGTH, type PullRequest } from "../shared/contracts";
import type { RepositoryProjects } from "../shared/projects";
import { ChoicePicker } from "./choice-picker";
import { tokensFor } from "./design";
import { absoluteTime, relativeTime } from "./list-presentation";
import { ProjectAvailability } from "./project-availability";
import type { useReviewLaunch } from "./review-action";
import { reviewProgress } from "./review-outcomes";
import { reviewPrimaryAction } from "./review-primary-action";
import { ActionButton, FieldLabel, Interactive, Tag } from "./ui";
import { useReviewAgents } from "./use-review-agents";
import { useReviewOutcomes } from "./use-review-outcomes";

export function PullRequestRow({ pr, match, theme, layout, navigation, configured, onOpenReviewer, launcher, currentHead, onOpenPR, visible, first, now }: {
  pr: PullRequest; match?: RepositoryProjects; configured: boolean; onOpenReviewer?: () => void;
  currentHead?: string | null; launcher: ReturnType<typeof useReviewLaunch>; onOpenPR: () => void;
  visible: boolean; first: boolean; now: number;
} & Pick<PluginSurfaceProps, "theme" | "layout" | "navigation">) {
  const [hovered, setHovered] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [selection, setSelection] = useState("");
  const [showInstructions, setShowInstructions] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const instructions = launcher.instructions(pr);
  const projects = match?.projects ?? [];
  const projectId = projects.length === 1 ? projects[0].projectId : projects.some((project) => project.projectId === selection) ? selection : "";
  const state = launcher.state(pr, projectId);
  const linked = useReviewAgents(pr, state?.result?.agentId);
  const outcomes = useReviewOutcomes(pr, linked.agents);
  const hasReview = Boolean(linked.pendingCreatedAgentId || linked.agents.length);
  const activeAgent = linked.agents.find((agent) => ["running", "initializing"].includes(agent.status));
  const featured = activeAgent ?? linked.agents[0];
  const progress = featured ? reviewProgress(featured, outcomes.runs, currentHead) : null;
  const canLaunch = match?.status === "available" && projects.length > 0;
  const action = reviewPrimaryAction({ agents: linked.agents, runs: outcomes.runs, currentHead,
    busy: Boolean(state?.busy), loading: linked.loading, failed: Boolean(linked.error), createdAgentId: linked.pendingCreatedAgentId,
    configured, canLaunch, projectId, draft: pr.draft });
  const t = tokensFor(theme, layout), c = t.colors;
  const openReview = async (url: string) => {
    setLinkError(null);
    try { await openExternalUrl(url); } catch { setLinkError("Could not open the review in your browser. Try again."); }
  };
  const start = () => void launcher.start(pr, projectId);
  const primary = () => {
    switch (action.kind) {
      case "start": start(); break;
      case "choose-project": setExpanded(true); break;
      case "configure": onOpenReviewer?.(); break;
      case "open-pr": onOpenPR(); break;
      case "open-agent": if (navigation) navigation.openAgent({ agentId: action.agentId }); else setExpanded(true); break;
      case "view-review": void openReview(action.url); break;
      case "retry-status": void linked.refresh(); break;
    }
  };
  const statusColor = progress?.status === "published" || progress?.status === "completed" ? c.statusSuccess
    : progress?.status === "blocked" || progress?.outdated ? c.statusWarning : linked.error ? c.statusDanger : c.foregroundMuted;
  const statusIcon = state?.busy || progress?.status === "reviewing" || progress?.status === "publishing" || progress?.status === "verifying" ? "LoaderCircle"
    : progress?.status === "published" ? "CircleCheck" : progress?.status === "completed" ? "Check" : progress?.status === "blocked" ? "OctagonAlert"
    : progress ? "Circle" : "CircleDashed";
  const label = action.kind === "start" && state?.error ? "Retry review"
    : action.kind === "open-agent" && !navigation ? "View agent details" : action.label;

  return <View accessibilityElementsHidden={!visible} importantForAccessibility={visible ? "auto" : "no-hide-descendants"}
    style={{ display: visible ? "flex" : "none", gap: 10, paddingVertical: layout.compact ? 12 : 11, paddingHorizontal: layout.compact ? 12 : 14,
    borderTopWidth: first ? 0 : 1, borderTopColor: c.border, borderLeftWidth: 2, borderLeftColor: expanded ? c.foreground : "transparent",
    backgroundColor: expanded ? c.surface1 : hovered ? c.surface1 : "transparent" }}>
    <View onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
      style={{ flexDirection: layout.compact ? "column" : "row", alignItems: layout.compact ? "stretch" : "center", gap: layout.compact ? 10 : 16 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, flex: layout.compact ? undefined : 1, minWidth: 0 }}>
        <View style={{ paddingTop: 2 }}><Icon name={pr.draft ? "GitPullRequestDraft" : "GitPullRequest"} size={15} color={pr.draft ? c.foregroundMuted : c.statusSuccess} /></View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Interactive t={t} accessibilityRole="link" accessibilityLabel={`Open ${pr.repository} #${pr.number}: ${pr.title}`} onPress={onOpenPR} style={({ pressed }) => ({ justifyContent: "center", opacity: pressed ? 0.65 : 1 })}>
            <Text numberOfLines={expanded ? undefined : 2} style={{ color: c.foreground, fontSize: 14, lineHeight: 20, fontWeight: "600" }}>{pr.title}</Text>
          </Interactive>
          <Text numberOfLines={1} style={{ ...t.num, color: c.foregroundMuted }}>{pr.repository} <Text style={{ color: c.foreground, fontWeight: "600" }}>#{pr.number}</Text> · {pr.author ? `@${pr.author}` : "deleted account"} · <Text accessibilityLabel={`Pull request updated ${absoluteTime(pr.updatedAt)}`}>{relativeTime(pr.updatedAt, now)}</Text></Text>
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 5, marginTop: 2 }}>
            <Tag t={t} icon={statusIcon} color={statusColor} label={state?.busy ? "Starting review…" : progress?.label ?? (linked.loading ? "Checking…" : linked.error ? "Status unavailable" : "Not reviewed")} />
            {progress?.outdated && <Tag t={t} icon="GitCommitHorizontal" color={c.statusWarning} label="New commits" />}
            {pr.draft && <Tag t={t} icon="PencilLine" color={c.statusWarning} label="Draft · local only" />}
            {linked.agents.length > 1 && <Tag t={t} icon="History" label={`${linked.agents.length} runs`} />}
            {!expanded && pr.labels.slice(0, 3).map((tag) => <Tag key={tag} t={t} icon="Tag" label={tag} />)}
            {!expanded && pr.labels.length > 3 && <Tag t={t} label={`+${pr.labels.length - 3}`} />}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: layout.compact ? "row" : "column", alignItems: layout.compact ? "center" : "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: 8, paddingLeft: layout.compact ? 25 : 0, maxWidth: layout.compact ? undefined : "38%" }}>
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, maxWidth: "100%" }}>
        <ActionButton title={label} size="sm" t={t} chosen={action.kind === "start" || action.kind === "configure"}
          icon={action.kind === "view-review" || action.kind === "open-pr" ? "ExternalLink" : action.kind === "open-agent" ? "ArrowUpRight" : "Bot"}
          disabled={action.kind === "starting" || action.kind === "checking" || (action.kind === "configure" && !onOpenReviewer)} onPress={primary} />
          {canLaunch && <ActionButton title={instructions.length > 0 ? "Edit instructions" : "Instructions"} icon="MessageSquarePlus" size="sm" t={t}
            disabled={state?.busy} onPress={() => setShowInstructions(true)} />}
        </View>
        <Interactive t={t} accessibilityRole="button" accessibilityLabel={`${expanded ? "Hide" : "Show"} details for ${pr.repository} #${pr.number}`}
          accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
          style={({ pressed }) => ({ minHeight: Math.max(24, t.touchTarget), paddingHorizontal: 4, flexDirection: "row", alignItems: "center", gap: 4, borderRadius: t.radius.sm, backgroundColor: pressed ? c.surface2 : "transparent" })}>
          <Text style={t.cap}>{expanded ? "Hide details" : "Details"}</Text>
          <Icon name={expanded ? "ChevronUp" : "ChevronDown"} size={13} color={c.foregroundMuted} />
        </Interactive>
      </View>
    </View>
    {state?.error && <Text accessibilityRole="alert" style={{ ...t.muted, color: c.statusDanger }}>{state.error}</Text>}
    {linkError && <Text accessibilityRole="alert" style={{ ...t.muted, color: c.statusDanger }}>{linkError}</Text>}
    {canLaunch && (showInstructions || instructions.length > 0) && <View style={{ gap: 8, paddingLeft: layout.compact ? 0 : 25 }}>
          <FieldLabel t={t} icon="MessageSquarePlus" title="Extra instructions for the next run" />
          <TextInput accessibilityLabel="Extra instructions or context" multiline textAlignVertical="top" editable={!state?.busy}
            value={instructions} onChangeText={(value) => launcher.setInstructions(pr, value)} maxLength={MAX_REVIEW_INSTRUCTIONS_LENGTH}
            placeholder="For example: Focus on session expiry and concurrent requests."
            placeholderTextColor={c.foregroundMuted} style={{ ...t.input, minHeight: 84, lineHeight: 19 }} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Text style={t.num}>{instructions.length.toLocaleString()} / {MAX_REVIEW_INSTRUCTIONS_LENGTH.toLocaleString()}</Text>
            <ActionButton title="Clear" size="sm" t={t} disabled={state?.busy} onPress={() => { launcher.setInstructions(pr, ""); setShowInstructions(false); }} />
          </View>
        </View>}
    {expanded && <View style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 12, gap: 12, paddingLeft: layout.compact ? 0 : 25 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: layout.compact ? 12 : 28 }}>
        <Spec t={t} label="Updated" value={absoluteTime(pr.updatedAt)} />
        {currentHead && <Spec t={t} label="Head" value={currentHead.slice(0, 12)} mono />}
        <View style={{ gap: 4, minWidth: 140 }}><Text style={t.cap}>Local project</Text><ProjectAvailability theme={theme} match={match} /></View>
      </View>
      {projects.length > 1 && <ChoicePicker label="Review project" placeholder="Select a local project" icon="Folder" t={t} size="sm"
        value={projectId} disabled={state?.busy} onChange={setSelection}
        options={projects.map((project) => ({ id: project.projectId, label: project.name, description: project.path }))} />}
      {pr.labels.length > 0 && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
        {pr.labels.map((tag) => <Tag key={tag} t={t} icon="Tag" label={tag} />)}
      </View>}
      {pr.draft && <Text style={{ ...t.muted, borderLeftWidth: 2, borderLeftColor: c.statusWarning, paddingLeft: 8 }}>This run saves findings locally and cannot publish to GitHub. Start a new run after marking the PR ready if you want to publish.</Text>}
      {canLaunch && <>

        {hasReview && <ActionButton title={state?.error ? "Retry review" : pr.draft ? "Review draft again locally" : "Run again"} icon="RotateCcw" size="sm" t={t}
          disabled={state?.busy || Boolean(activeAgent) || Boolean(linked.pendingCreatedAgentId) || linked.loading || Boolean(linked.error) || !projectId || !configured} onPress={start} />}
        {!configured && onOpenReviewer && <ActionButton title="Configure reviewer" icon="Settings2" size="sm" t={t} onPress={onOpenReviewer} />}
        {!configured && <Text style={t.muted}>Save a model in Reviewer setup before starting a review.</Text>}
        {activeAgent && <Text style={t.muted}>A review is already running. Open its agent to follow progress.</Text>}
      </>}
      {linked.error && <View style={{ gap: 6 }}>
        <Text accessibilityRole="alert" style={{ ...t.muted, color: c.statusWarning }}>{linked.error}</Text>
        <ActionButton title="Reload review agents" icon="RefreshCw" size="sm" t={t} disabled={linked.loading} onPress={() => void linked.refresh()} />
      </View>}
      {outcomes.error && <Text accessibilityRole="alert" style={{ ...t.muted, color: c.statusWarning }}>{outcomes.error}</Text>}
      {linked.agents.length > 0 && <View style={{ gap: 8 }}>
        <FieldLabel t={t} icon="History" title="Review history" hint={`${linked.agents.length} ${linked.agents.length === 1 ? "run" : "runs"}`} />
        {linked.agents.map((agent) => {
          const history = reviewProgress(agent, outcomes.runs, currentHead);
          const tone = history.status === "published" || history.status === "completed" ? c.statusSuccess : history.status === "blocked" || history.outdated ? c.statusWarning : c.border;
          return <View key={agent.id} style={{ gap: 5, paddingVertical: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: c.border, borderLeftWidth: 2, borderLeftColor: tone, borderRadius: t.radius.sm, backgroundColor: c.surface0 }}>
            <Text style={t.strong}>{agent.title || `Agent ${agent.id.slice(0, 8)}`}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5 }}>
              <Tag t={t} label={history.label} color={tone === c.border ? undefined : tone} />
              <Tag t={t} label={agent.status} />
              <Text accessibilityLabel={`Updated ${absoluteTime(agent.updatedAt)}`} style={t.num}>{relativeTime(agent.updatedAt, now)}</Text>
            </View>
            {history.headSha && <Text selectable style={t.num}>Reviewed commit {history.headSha.slice(0, 12)}{history.outdated ? " · new commits since" : ""}</Text>}
            {history.reason && <Text style={t.muted}>{history.reason}</Text>}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {navigation ? <ActionButton title="Open agent" icon="ArrowUpRight" size="sm" t={t} onPress={() => navigation.openAgent({ agentId: agent.id })} />
                : <Text selectable style={t.mono}>Agent {agent.id}</Text>}
              {history.reviewUrl && <ActionButton title="View review" icon="ExternalLink" size="sm" t={t} onPress={() => void openReview(history.reviewUrl!)} />}
            </View>
          </View>;
        })}
      </View>}
      {linked.pendingCreatedAgentId && !linked.agents.some((agent) => agent.id === linked.pendingCreatedAgentId) && <Text selectable style={t.mono}>Agent {linked.pendingCreatedAgentId}</Text>}
      <ActionButton title="Open pull request on GitHub" icon="ExternalLink" size="sm" t={t} onPress={onOpenPR} />
      {state?.busy && <Text style={t.muted}>Fetching PR commits and creating an isolated worktree…</Text>}
    </View>}
  </View>;
}

function Spec({ t, label, value, mono = false }: { t: ReturnType<typeof tokensFor>; label: string; value: string; mono?: boolean }) {
  return <View style={{ gap: 4, minWidth: 120 }}>
    <Text style={t.cap}>{label}</Text>
    <Text selectable style={mono ? t.num : { ...t.muted, color: t.colors.foreground }}>{value}</Text>
  </View>;
}
