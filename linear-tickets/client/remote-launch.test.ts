import assert from "node:assert/strict";
import { test } from "node:test";
import type { PaseoApi, PaseoWorkspaceAgentCreateOptions, PaseoWorkspaceCreateOptions } from "@getpaseo/client";
import { RemoteLaunches, type RemoteLaunchDeps, type RemoteLaunchInput } from "./remote-launch";

const input: RemoteLaunchInput = {
  id: "ENG-42", projectId: "remote-project", baseBranch: "", instructions: "Add a test.", markInProgress: true,
  requestId: "5f6f1154-5838-4439-b981-b3c9d9831488", config: { provider: "claude/sonnet", modeId: "plan" },
};
const plan = { title: "ENG-42: Fix it", prompt: "Fix ENG-42", labels: { "linear.issueId": "issue-1" }, branchNames: ["victor/eng-42", "victor/eng-42-5f6f1154"], warnings: ["Prepared warning"] };

function host(projects: object[], create: (options: PaseoWorkspaceAgentCreateOptions) => Promise<{ id: string }>, workspaces: PaseoWorkspaceCreateOptions[] = []) {
  return {
    projects: { list: async () => ({ projects }) },
    workspaces: { create: async (options: PaseoWorkspaceCreateOptions) => { workspaces.push(options); return { agents: { create } }; } },
  } as unknown as Pick<PaseoApi, "projects" | "workspaces">;
}

test("a launch on another host creates the workspace and agent there from the prepared plan", async () => {
  const calls: string[] = [];
  const deps: RemoteLaunchDeps = {
    prepare: async (value) => { calls.push(`prepare:${value.id}:${value.instructions}`); return plan; },
    markInProgress: async () => { calls.push("mark"); return { warnings: ["Marked warning"] }; },
  };
  const workspaces: PaseoWorkspaceCreateOptions[] = [];
  const target = host([{ projectId: "remote-project", projectKind: "git", projectRootPath: "/srv/repo" }], async (options) => {
    calls.push("agent");
    assert.deepEqual(options.config, input.config);
    assert.equal(options.prompt, "Fix ENG-42");
    assert.deepEqual(options.labels, plan.labels);
    return { id: "remote-agent" };
  }, workspaces);
  const result = await new RemoteLaunches().launch(target, deps, input);
  assert.deepEqual(result, { agentId: "remote-agent", warnings: ["Prepared warning", "Marked warning"] });
  assert.deepEqual(calls, ["prepare:ENG-42:Add a test.", "mark", "agent"]);
  // No base branch typed: the other host starts from its repository default.
  assert.deepEqual(workspaces[0].source, { kind: "worktree", projectId: "remote-project", cwd: "/srv/repo", action: "branch-off", branchName: "victor/eng-42" });
  const typed = await new RemoteLaunches().launch(target, deps, { ...input, baseBranch: "origin/develop", requestId: "6f7f2265-5949-4548-a092-c4d0e4942599" });
  assert.equal(typed.agentId, "remote-agent");
  assert.equal((workspaces[1].source as { baseBranch?: string }).baseBranch, "origin/develop");
});

test("a launch that fails before creation can retry, but an uncertain creation is never repeated", async () => {
  let prepares = 0, creates = 0;
  const deps: RemoteLaunchDeps = { prepare: async () => { prepares++; return plan; }, markInProgress: async () => ({ warnings: [] }) };
  const launches = new RemoteLaunches();
  await assert.rejects(launches.launch(host([], async () => ({ id: "x" })), deps, input), /no longer available on that host/);
  const failing = host([{ projectId: "remote-project", projectKind: "directory", projectRootPath: "/srv/repo" }], async () => { creates++; throw new Error("Response lost"); });
  await assert.rejects(launches.launch(failing, deps, input), /could not be confirmed/);
  await assert.rejects(launches.launch(failing, deps, input), /could not be confirmed/);
  assert.equal(prepares, 2);
  assert.equal(creates, 1);
});

test("a failed status change on a launch elsewhere only warns", async () => {
  const deps: RemoteLaunchDeps = { prepare: async () => ({ ...plan, warnings: [] }), markInProgress: async () => { throw new Error("daemon disconnected"); } };
  const target = host([{ projectId: "remote-project", projectKind: "directory", projectRootPath: "/srv/repo" }], async () => ({ id: "remote-agent" }));
  const result = await new RemoteLaunches().launch(target, deps, input);
  assert.deepEqual(result, { agentId: "remote-agent", warnings: ["Could not mark the ticket in progress: daemon disconnected"] });
  const unmarked = await new RemoteLaunches().launch(target, { ...deps, markInProgress: async () => { throw new Error("should not run"); } }, { ...input, markInProgress: false });
  assert.deepEqual(unmarked.warnings, []);
});
