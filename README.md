# Paseo plugins

Plugins that extend [Paseo](https://paseo.sh) with sidebar views, agent tools, and chat cards.
Each plugin lives in its own folder and is installed independently. See the
[plugin documentation](https://paseo.sh/docs/plugins) for the plugin API.

## Available plugins

| Plugin | Description | Requires |
| --- | --- | --- |
| [linear-tickets](./linear-tickets) | Connects to Linear's GraphQL API (read queries; optionally marks a ticket In Progress on launch). Shows the tickets assigned to you as a list or a status board, with label-group, missing-label, customer, status and dependency filters; the layout, sort and filters are remembered. Shows customer requests, maps labels to repositories (falling back to the latest repository used), then launches an agent on the host of your choice with your chosen base branch, provider and model. The launch prompt is customizable per host. | Paseo ≥ 0.9.1, Node.js ≥ 22 on the daemon host |
| [peer-agents](./peer-agents) | Lets agents choose a registered project, create an independent peer in a new workspace, and exchange messages with injected MCP tools. | Paseo ≥ 0.9.1, Node.js ≥ 22 and Paseo CLI on the daemon host |
| [github-reviews](./github-reviews) | Lists open GitHub PRs requested for review, already reviewed by you, or created by you, with locally saved filters and reviewer setup. Matches local projects and launches review agents in isolated PR worktrees. Refreshes every minute while open. Uses the host's GitHub CLI account. | Paseo ≥ 0.11.2, Node.js ≥ 22 and GitHub CLI on the daemon host |

## Install

Install a plugin from its folder with the Paseo CLI:

```sh
cd linear-tickets
npm ci
npm run typecheck
npm test
paseo plugin install "$PWD"
```

Enable plugins in Paseo Settings → Plugins if needed, then reload after source
changes:

```sh
paseo plugin reload linear-tickets
```

Each plugin's README covers its own setup, permissions and behavior.

## Development

Every plugin is checked with the same two commands before installing:

```sh
npm run typecheck   # tsc --noEmit against the Paseo SDK
npm test            # node --test with the plugin's own test files
```

## Adding a plugin

Create a new folder at the repository root containing `paseo-plugin.json`, the
`index.client.tsx` / `index.server.ts` entrypoints, and a README describing what
it does and what it requires. Add a row to the table above.
