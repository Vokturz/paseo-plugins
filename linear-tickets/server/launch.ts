import type { PaseoApi } from "@getpaseo/client";
import type { RpcInput } from "@getpaseo/plugin";
import { launchAgentRpc, prepareLaunchRpc, type TicketDetail } from "../shared/contracts";
import { ticketIntroMarker, ticketIntroSchema } from "../shared/ticket-intro";
import { buildPrompt } from "./context";
import type { LinearService } from "./linear";
import { findProject, readBranches } from "./projects";
import { createTicketAgent, safeBranchName, ticketAgentTitle, ticketBranchNames } from "../shared/agent-creation";

export { safeBranchName };
import { TICKET_MCP_NAME, ticketMcpServer, writeTicketMcpScript } from "./ticket-mcp";

type Start = RpcInput<typeof launchAgentRpc>;
type Prepare = RpcInput<typeof prepareLaunchRpc>;
type Prepared = TicketAgentPlan & { warnings: string[] };
const MAX_PREPARED = 50;
type Result = { agentId: string; warnings: string[] };
type Options = { promptTemplate?: string; markInProgress?: boolean; linearAccess?: boolean };

export type TicketAgentPlan = { title: string; prompt: string; labels: Record<string, string>; branchNames: string[] };

// Everything about the new agent that comes from the ticket, independent of the host it runs on.
export function ticketAgentPlan(detail: TicketDetail, instructions: string, requestId: string, options: Options = {}): TicketAgentPlan {
  return {
    title: ticketAgentTitle(detail.issue.identifier, detail.issue.title),
    prompt: ticketLaunchPrompt(detail, instructions, options),
    labels: { "linear.issueId": detail.issue.id, "linear.identifier": detail.issue.identifier, "linear.url": detail.issue.url },
    branchNames: ticketBranchNames(safeBranchName(detail.issue.branchName), detail.issue.identifier, requestId),
  };
}

export function ticketLaunchPrompt(detail: TicketDetail, instructions: string, options: Options = {}): string {
  const prompt = buildPrompt(detail, instructions, options.promptTemplate, options.linearAccess ?? false);
  const intro = ticketIntroSchema.safeParse({ ...detail.issue, linearAccess: options.linearAccess ?? false,
    focus: Array.from(instructions.trim()).slice(0, 280).join("") + (Array.from(instructions.trim()).length > 280 ? "…" : "") });
  return intro.success ? `${prompt}\n\n${ticketIntroMarker(intro.data)}` : prompt;
}

export class Launcher {
  private readonly requests = new Map<string, { fingerprint: string; result: Promise<Result> }>();
  private readonly active = new Map<string, Promise<Result>>();
  // Launches on another host: the ticket each request prepared, and its one status change.
  private readonly prepared = new Map<string, { id: string; detail: Pick<TicketDetail, "issue" | "teamId"> }>();
  private readonly marked = new Map<string, Promise<string[]>>();

  constructor(
    private readonly linear: Pick<LinearService, "detail" | "markInProgress">,
    private readonly branches = readBranches,
    private readonly ticketScript: () => Promise<string> = () => writeTicketMcpScript(),
  ) {}

  start(input: Start, paseo: PaseoApi, options: Options = {}): Promise<Result> {
    const fingerprint = JSON.stringify([input.id, input.projectId, input.baseBranch, input.provider, input.modeId, input.thinkingOptionId, input.instructions, options.promptTemplate ?? "", options.markInProgress ?? false, options.linearAccess ?? false]);
    const prior = this.requests.get(input.requestId);
    if (prior) {
      if (prior.fingerprint !== fingerprint) return Promise.reject(new Error("This launch request has already been used. Reopen the ticket to start another agent."));
      return prior.result;
    }
    const active = this.active.get(fingerprint);
    if (active) {
      this.requests.set(input.requestId, { fingerprint, result: active });
      return active;
    }
    let creationStarted = false;
    const result = this.launch(input, paseo, options, () => { creationStarted = true; });
    this.requests.set(input.requestId, { fingerprint, result });
    this.active.set(fingerprint, result);
    void result.then(() => this.active.delete(fingerprint), () => {
      this.active.delete(fingerprint);
      // A creation request may have succeeded before its response was lost.
      // Keep that result so retrying this request cannot create a second agent.
      if (!creationStarted) {
        for (const [id, entry] of this.requests) {
          if (entry.result === result) this.requests.delete(id);
        }
      }
    });
    return result;
  }

  private async launch(input: Start, paseo: PaseoApi, options: Options, onCreate: () => void): Promise<Result> {
    const project = await findProject(paseo, input.projectId);
    if (project.projectKind === "git") {
      const available = await this.branches(project.projectRootPath);
      if (!input.baseBranch || !available.branches.some((branch) => branch.id === input.baseBranch)) {
        throw new Error("Select an available base branch for this project.");
      }
    } else if (input.baseBranch) {
      throw new Error("This project does not support Git branches.");
    }
    const detail = await this.linear.detail(input.id);
    // Written before any creation so a failure here cannot leave a half-launched ticket.
    const mcpServers = options.linearAccess ? { [TICKET_MCP_NAME]: ticketMcpServer(await this.ticketScript(), detail.issue.id) } : undefined;
    onCreate();
    const plan = ticketAgentPlan(detail, input.instructions, input.requestId, options);
    const agent = await createTicketAgent(paseo, {
      ...plan,
      project,
      ...(project.projectKind === "git" ? { baseBranch: input.baseBranch } : {}),
      requestId: input.requestId,
      config: { provider: input.provider, modeId: input.modeId, thinkingOptionId: input.thinkingOptionId, ...(mcpServers ? { mcpServers } : {}) },
      beforeAgent: options.markInProgress ? () => this.markInProgress(detail) : undefined,
    });
    const warnings = [...detail.warnings, ...agent.warnings];
    if (mcpServers && agent.supportsMcpServers === false) {
      warnings.push("This provider does not load MCP servers, so the agent has no Linear tools. It was still told about them; choose another provider to let it update the ticket.");
    }
    return { agentId: agent.agentId, warnings };
  }

  // A launch on another host: the client creates the workspace and agent through that host's
  // API, so this host only reads the ticket and builds the prompt. The ticket's Linear tools
  // need this host's key and files, so those agents are told to leave Linear unchanged.
  async prepare(input: Prepare, options: Options = {}): Promise<Prepared> {
    const detail = await this.linear.detail(input.id);
    const plan = ticketAgentPlan(detail, input.instructions, input.requestId, { ...options, linearAccess: false });
    this.prepared.delete(input.requestId);
    this.prepared.set(input.requestId, { id: input.id, detail: { issue: detail.issue, teamId: detail.teamId } });
    while (this.prepared.size > MAX_PREPARED) this.prepared.delete(this.prepared.keys().next().value!);
    const warnings = [...detail.warnings];
    if (options.linearAccess) warnings.push("Linear tools are only available to agents started on the host that holds the Linear key, so this agent was told to leave Linear unchanged.");
    return { ...plan, warnings };
  }

  // Runs at most once per launch request, so a retried launch cannot move the ticket twice.
  markPrepared(id: string, requestId: string): Promise<string[]> {
    const prior = this.marked.get(requestId);
    if (prior) return prior;
    const prepared = this.prepared.get(requestId);
    if (prepared && prepared.id !== id) return Promise.reject(new Error("This launch request has already been used. Reopen the ticket to start another agent."));
    const result = (prepared ? Promise.resolve(prepared.detail) : this.linear.detail(id)).then((detail) => this.markInProgress(detail));
    this.marked.set(requestId, result);
    while (this.marked.size > MAX_PREPARED) this.marked.delete(this.marked.keys().next().value!);
    void result.catch(() => this.marked.delete(requestId));
    return result;
  }

  // Best-effort, and before the agent exists so its own set_status calls always come after
  // this one. A failed transition only warns; request dedupe keeps a retry from re-running it.
  async markInProgress(detail: Pick<TicketDetail, "issue" | "teamId">): Promise<string[]> {
    try {
      const outcome = await this.linear.markInProgress(detail.issue, detail.teamId);
      return !outcome.changed && outcome.note ? [outcome.note] : [];
    } catch (error) {
      return [`Could not mark the ticket in progress: ${error instanceof Error ? error.message : "unknown error"}`];
    }
  }
}
