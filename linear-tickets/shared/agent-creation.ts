import type { PaseoAgentConfig, PaseoApi } from "@getpaseo/client";

// Workspace and agent creation shared by launches on this plugin's own host (run by the
// server) and launches on another host (run by the client through that host's API).
// Nothing here touches Node APIs, so both bundles can use it.

export type LaunchProject = { projectId: string; projectKind: string; projectRootPath: string };
export type AgentConfig = Pick<PaseoAgentConfig, "provider" | "modeId" | "thinkingOptionId" | "mcpServers">;
export type TicketAgentRequest = {
  project: LaunchProject;
  /** A branch ref on the target host. Omitted: that host uses the repository's default branch. */
  baseBranch?: string;
  /** Git branch names to try in order; only the next one is tried after a name collision. */
  branchNames: string[];
  requestId: string;
  title: string;
  prompt: string;
  labels: Record<string, string>;
  config: AgentConfig;
  /** Runs once the workspace exists and before the agent is created; returns warnings. */
  beforeAgent?: () => Promise<string[]>;
};
export type TicketAgentResult = { agentId: string; warnings: string[]; supportsMcpServers?: boolean };

// Linear computes the branch name with the workspace's branch-format setting, so it is
// the name users expect — but a stored value is not guaranteed to be a safe git ref.
const UNSAFE_BRANCH_CHARS = "~^:?*[]\\";
export function safeBranchName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  if (!name || name.length > 250 || /\s/.test(name)) return null;
  if (name.includes("..") || name.includes("@{") || name.endsWith(".lock")) return null;
  if (name.startsWith("/") || name.startsWith(".") || name.endsWith("/") || name.endsWith(".")) return null;
  if ([...name].some((char) => char.charCodeAt(0) < 0x20 || UNSAFE_BRANCH_CHARS.includes(char))) return null;
  return name;
}

// A failed worktree create that names an existing branch is the only workspace failure
// worth retrying: git reports it as "a branch named '<name>' already exists".
export function isBranchCollision(error: unknown): boolean {
  return error instanceof Error && /already exists/i.test(error.message);
}

// Prefer Linear's canonical branch name. Unlike the synthesized fallback it carries no
// request suffix, so a second launch of the same ticket would collide: retry exactly
// once with the short request-id suffix before surfacing any other failure.
export function ticketBranchNames(canonical: string | null, identifier: string, requestId: string): string[] {
  const suffix = requestId.slice(0, 8);
  if (canonical) return [canonical, `${canonical}-${suffix}`];
  const slug = identifier.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 40) || "ticket";
  return [`${slug}-${suffix}`];
}

export function ticketAgentTitle(identifier: string, title: string): string {
  return `${identifier}: ${title}`.slice(0, 60);
}

export async function createTicketAgent(paseo: Pick<PaseoApi, "workspaces">, request: TicketAgentRequest): Promise<TicketAgentResult> {
  const { project } = request;
  const git = project.projectKind === "git";
  const branchNames = git && request.branchNames.length ? request.branchNames : [""];
  let workspace;
  for (let attempt = 0; ; attempt++) {
    try {
      workspace = await paseo.workspaces.create({
        title: request.title,
        // A distinct request id keeps the suffixed retry from being deduplicated as the failed create.
        requestId: `${request.requestId}-workspace${attempt ? "-retry" : ""}`,
        source: git
          ? { kind: "worktree", projectId: project.projectId, cwd: project.projectRootPath, action: "branch-off", ...(request.baseBranch ? { baseBranch: request.baseBranch } : {}), branchName: branchNames[attempt] }
          : { kind: "directory", projectId: project.projectId, path: project.projectRootPath },
      });
      break;
    } catch (error) {
      if (!git || attempt >= branchNames.length - 1 || !isBranchCollision(error)) {
        throw new Error("Workspace creation could not be confirmed. Check this project's workspaces before reopening the ticket to try again.");
      }
    }
  }
  const warnings = request.beforeAgent ? await request.beforeAgent() : [];
  const agent = await workspace.agents.create({
    config: request.config,
    title: request.title,
    prompt: request.prompt,
    requestId: request.requestId,
    clientMessageId: request.requestId,
    labels: request.labels,
  }).catch(() => {
    throw new Error("Agent creation could not be confirmed. Check the workspace's agents before reopening this ticket to try again.");
  });
  return { agentId: agent.id, warnings, supportsMcpServers: agent.capabilities?.supportsMcpServers };
}
