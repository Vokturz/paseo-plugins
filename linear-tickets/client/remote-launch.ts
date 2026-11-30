import type { PaseoApi } from "@getpaseo/client";
import { createTicketAgent, type AgentConfig } from "../shared/agent-creation";

// Starting a ticket agent on another Paseo host. Linear stays with this plugin's host: it
// reads the ticket and builds the prompt (prepare), and moves the ticket In Progress (mark).
// The workspace and agent are created through the chosen host's own API.

export type RemoteLaunchInput = {
  id: string;
  projectId: string;
  /** A ref on the chosen host; empty uses that repository's default branch. */
  baseBranch: string;
  config: AgentConfig;
  instructions: string;
  markInProgress: boolean;
  requestId: string;
};
export type RemoteLaunchDeps = {
  prepare(input: { id: string; instructions: string; requestId: string }): Promise<{ title: string; prompt: string; labels: Record<string, string>; branchNames: string[]; warnings: string[] }>;
  markInProgress(input: { id: string; requestId: string }): Promise<{ warnings: string[] }>;
};
export type RemoteLaunchResult = { agentId: string; warnings: string[] };

export class RemoteLaunches {
  // Like the server's launcher: a request that reached creation is never repeated, because
  // its workspace or agent may exist even though the response was lost.
  private readonly started = new Map<string, Promise<RemoteLaunchResult>>();

  launch(target: Pick<PaseoApi, "projects" | "workspaces">, deps: RemoteLaunchDeps, input: RemoteLaunchInput): Promise<RemoteLaunchResult> {
    const prior = this.started.get(input.requestId);
    if (prior) return prior;
    let creating = false;
    const result = (async () => {
      const plan = await deps.prepare({ id: input.id, instructions: input.instructions, requestId: input.requestId });
      const project = (await target.projects.list()).projects.find((item) => item.projectId === input.projectId);
      if (!project?.projectRootPath) throw new Error("This project is no longer available on that host. Reload the choices and select one again.");
      creating = true;
      const created = await createTicketAgent(target, {
        project,
        ...(project.projectKind === "git" && input.baseBranch ? { baseBranch: input.baseBranch } : {}),
        branchNames: plan.branchNames,
        requestId: input.requestId,
        title: plan.title,
        prompt: plan.prompt,
        labels: plan.labels,
        config: input.config,
        // Best-effort, as on this host: a failed status change only warns.
        beforeAgent: input.markInProgress ? () => deps.markInProgress({ id: input.id, requestId: input.requestId }).then((value) => value.warnings,
          (error) => [`Could not mark the ticket in progress: ${error instanceof Error ? error.message : "unknown error"}`]) : undefined,
      });
      return { agentId: created.agentId, warnings: [...plan.warnings, ...created.warnings] };
    })();
    this.started.set(input.requestId, result);
    result.catch(() => { if (!creating) this.started.delete(input.requestId); });
    return result;
  }
}
