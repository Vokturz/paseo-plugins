# Linear tickets

A Paseo sidebar plugin that connects to Linear's GraphQL API, shows tickets assigned to you as a
list or a status board (filtered and searched server-side across your workspace, including by
cycle, label group and customer), and starts an agent with the ticket details, comments, relationships
and customer requests in its first prompt. The conversation shows a
Linear ticket card with status, priority, additional direction, and the launch-time access
setting. Expand **Full instructions and context** to read the complete original message.

![Ticket list with status filters, search and sorting](images/02-ticket-list.png)
![Starting an agent from a ticket](images/01-create-agent.png)
![The launch form on mobile](images/03-create-agent-mobile.jpeg)

## Install

Requires Paseo 0.9.1 or newer and Node.js 22 or newer on the daemon host.

From npm, with Paseo 0.9 or newer (the pinned package and its production
dependencies are installed for you):

```sh
paseo plugin add npm:paseo-linear-tickets@0.4.0
```

From a local checkout:

```sh
cd linear-tickets
npm ci
npm run typecheck
npm test
paseo plugin install /absolute/path/to/linear-tickets
```

Enable plugins in Paseo Settings → Plugins if needed. Open **Linear tickets** in
the sidebar or **Open Linear tickets** in the command center. After source changes:

```sh
paseo plugin reload linear-tickets
```

## Connect and start work

1. Create a personal Linear API key in Settings → Security & access. Read permission
   and access to the relevant teams are sufficient for browsing; write permission is needed
   for launch-time status changes and agent access to Linear (see below).
2. Paste it into **Connect Linear**. Alternatively, set `LINEAR_API_KEY` in the
   Paseo daemon's environment before starting the daemon.
3. Select an assigned ticket. Preview the ticket context. When Paseo is connected to more
   than one host, choose the **Host** the agent runs on (see below). Choose a Paseo project.
   For Git projects, select a base branch from the local or remote branches known
   to the checkout. Choose a provider, then search its models. When supported, choose the
   provider's change mode and the model's reasoning level under **Mode and reasoning**,
   then optionally add instructions.
4. Select **Start agent with ticket**, then **Open agent**.

After an agent starts successfully, the plugin remembers that provider's model, change
mode, and reasoning level on this host. The most recently used provider is restored the
next time the launcher opens, and switching providers restores each provider's own choices.
Choices that are no longer advertised by Paseo are safely ignored.

## Choosing the host an agent runs on

When the Paseo app is connected to more than one host, the launch form starts with a
**Host** picker. It lists this host (the one running the plugin, which holds the Linear key
and the plugin settings) and every other host that is currently connected. The most recently
used host is selected again the next time, once it is connected; otherwise this host is used.

On another host:

- Projects, providers, models, modes and reasoning levels come from that host, and the
  workspace and agent are created there. The other host does not need this plugin installed,
  although the Linear ticket panel and agent badges only appear on hosts that have it.
- The ticket is still read, the prompt built from your template, and the ticket optionally
  marked In Progress here, with this host's Linear key.
- Branches cannot be listed on another host. Leave **Base branch** empty to start the new
  ticket worktree from that repository's default branch, or type a branch that exists there
  (for example `origin/main`).
- The `linear_ticket` tools need this host's key and files, so agents on other hosts do not
  get them and are told to leave Linear unchanged, whatever **Agent access to Linear** says.
- Repository mappings name this host's projects, so a launch elsewhere does not change them.
  A mapping still preselects a project there when the project id matches, and a Linear project
  name still matches by name.

**Paseo agents** on the ticket lists linked agents from every connected host, and **Open
agent** opens each on its own host.

## Layouts, filters and saved preferences

The tickets assigned to you can be shown as a **List** or as a **Board**. The board has one
column per workflow status, ordered the way work moves (triage, backlog, todo, in progress,
review, done, canceled), and each column header shows its count. Cards show the identifier,
priority, title, cycle, project, estimate, labels in their Linear colors, and customers. Selecting a card opens
the ticket. If a column has tickets that are not loaded yet, it says so and offers **Load all
tickets**.

Search and the List / Board switch sit on one line. Below them, a bar of filters (**Cycle**,
**Labels**, **Customer**, **Depends**) and **Sort** opens one panel at a time, and each button
shows what it is set to. Active filters appear as chips under the bar; select a chip's × to
remove it, or **Clear all**. In the list layout, a strip of statuses with their counts sits
above the table. All filters run in Linear, so they cover every ticket and not only the loaded
pages.

- **Cycle.** **Current cycle**, **Next cycle** and **Previous cycle** follow each team's own
  cycles, so they work across every team you are on. **No cycle** shows unplanned tickets. The
  panel also lists each of your teams' recent, current and upcoming cycles, with their dates,
  to pick one by name. Cycles you pick are alternatives. Rows and cards show the ticket's
  cycle, in full ink while it runs.
- **Labels.** The panel starts with the most common labels among the loaded tickets, one tap
  each. Label groups appear the way Linear's picker shows them (`Area / Core API`).
  Labels from the same group are alternatives, and labels from different groups must all
  match. For example, `Area / Core API` or `Area / Evals`, and `Bug / Reliability`. Labels are
  matched by group and name, so a group defined in several teams filters as one.
- **Missing a label from.** Shows tickets with no label from a group, such as tickets nobody
  has given an Area yet.
- **Customers.** Shows tickets with a customer request from specific customers, or from any
  customer. The filter only appears when the workspace has customers.

The layout, filters, status, dependency filter and sort order are saved on the host and
restored the next time the surface opens. A refresh therefore keeps the same view. Status
counts and the cached first page follow the active filters.

Tickets load in pages of 50. By default they cover **open work only** — completed,
canceled and duplicated states are hidden server-side; the **Settings** menu (gear in
the header) has a toggle to include them. The status chips show counts over exactly
what the list shows, following that setting — Linear's GraphQL exposes no aggregation,
so they come from a bounded server pass (25 pages × 50; counts show a “+” when your
assignments exceed that) and selecting a chip filters the list server-side by that
exact state name. The search box filters the loaded tickets
instantly and, from two characters up, also runs Linear's workspace-wide search:
its matches appear in a separate **Across Linear** section, and tickets already on
the list are not repeated there. Sort by **Updated**, **Created**, **Due date** or
**Priority**, then **Newest / Oldest** (for due dates: latest / soonest; for priority:
highest / lowest); missing dates and tickets with no priority sort last. Sorting
applies to the loaded tickets; choose **Load all tickets** to include
every assignment. Archived tickets are excluded.

The **Dependencies** filter can focus the assigned list on tickets that are **Blocking
others** or are themselves **Blocked**. This filtering runs in Linear, so it covers every
assignment rather than only loaded pages. Rows show compact **Blocks N** and **Blocked by N**
badges whenever a dependency is present.

The most recent first page and its status counts are cached on the Paseo host. Reopening
the surface within five minutes uses that snapshot immediately instead of querying Linear
again; older snapshots are shown while a fresh request runs. The list shows when it was
last updated, and **Refresh tickets** always requests a fresh page. Caches are isolated by
the connected Linear credential and by the open/closed-ticket setting.

The surface uses the same instrument style as Wingman Lens cards: near-square corners, thin
rules, small uppercase monospace captions, numbers in tabular figures, and colour kept for
status (workflow state, priority, overdue and blocked work) rather than decoration.

Rows show the ticket's priority, a status colour and icon for its workflow state, its cycle,
label chips, a due date (amber within three days, red once overdue) and estimate when your
team sets them, and a relative
timestamp ("3h ago"), with the absolute date in the accessibility label. Status colours follow Linear's workflow category (`started`,
`completed`, `canceled`, `backlog`, `unstarted`, `duplicate`, …), so custom state
names such as "In Review" get the right tone in any workspace; keyword matching on
the state name remains as a fallback for categories that are not recognised. Status symbols
distinguish a segmented backlog circle, an empty Todo circle, a filled In Progress circle,
and a padlock for blocked work. The status filter chips use the same symbols as ticket
badges. While tickets load,
placeholder rows stand in for the table so the layout does not jump.

For Git projects, the plugin creates a dedicated worktree from the selected base
branch, using Linear's own branch name for the ticket (which respects your workspace's
branch-format setting) so Linear's GitHub integration keeps matching branches to issues.
If that name is missing or not a safe git ref, a `<ticket id>–<request id>` fallback is
used instead. When the branch already exists — for example a second launch of the same
ticket — the worktree is created once more with a short request-id suffix appended.
Your existing checkout is not switched. Remote
branches use their locally fetched state; fetch in the project first if you need
the newest remote commits. Projects without Git use their project directory.

Each created agent keeps the Linear issue ID, identifier and URL in its Paseo labels.
Opening that ticket later shows its linked agents and lets you jump straight back to
them, including after the plugin or daemon restarts. In the other direction, the
agent shows a persistent ticket-number pill beside its composer; selecting it opens the
issue in Linear. The command-center action **Open linked Linear ticket** opens the ticket
panel as a fallback. These references live with Paseo's agent records rather than being
copied into the agent prompt. Archived agents are omitted from a ticket's linked-agent
list and their pills are removed.

The launch fetches fresh details, relationships and comments through Linear's GraphQL API.
Relationships arrive in both directions — links the ticket makes and links pointing at it
(blocks, blocked by, related, duplicates, duplicated by) — and appear as a compact
**Relationships** list above the JSON snapshot, so the agent sees blockers before starting
work. Status changes arrive the same way: a compact **Status changes** line (for example
"Todo → In Progress → Done (currently Done)") and the raw state-history spans in the JSON
snapshot. The JSON response is preserved in the prompt, including the description and any
returned links. Linked documents and attachments are not downloaded. If comments
are unavailable, the preview and agent prompt say so. Context over 200,000 characters
is rejected rather than silently truncated.

The ticket preview shows the ticket's project, team, assignee, labels, priority, dates
(including due date and estimate when set), a status-history line, its **Customer requests**,
and a **Related tickets** section.
That section includes the parent, subissues, blockers, blocked tickets, duplicates, and
general relations returned by Linear—even when those tickets are unassigned or assigned
to somebody else. It stays collapsed behind a **Show related tickets** toggle until needed;
tickets assigned to the connected Linear user are highlighted. Selecting one opens its
own detail and launch view. The preview then
renders the description as Markdown: headings, bullet and numbered lists, task
checkboxes, pipe tables, quotes, dividers, bold text, inline code and fenced code
blocks. Tables scroll horizontally when they are too wide and keep their column
alignment. Code blocks carry a copy button, and **Copy context** copies the exact
JSON snapshot that will be sent to the agent. HTTPS images linked with standard
Markdown image syntax and interactive HTTPS links are rendered too.
Images are loaded by the Paseo client only for display and are not downloaded into the
agent's workspace or added to its prompt. Provider badges, available modes, and reasoning
levels are read from the configured Paseo provider catalog; unavailable capabilities stay
out of the form.

## Customer requests

Customer requests (Linear's customer needs) appear in the preview. Each one shows the customer,
its tier, whether it is marked important, and a link to the source. Requests attached to the
ticket's project but not to any ticket are shown too, marked "On the project". The agent
receives the same requests: a compact **Customer requests** block in the prompt, and
`customerRequests` in the JSON snapshot. If the workspace does not use customers, nothing is
shown.

## Repository mappings

Opening a ticket preselects where its agent runs. The plugin checks, in this order:

1. **Labels.** In **Settings → Repository mappings**, pick a label group and map each label to
   a Paseo project and, for Git projects, a base branch. This suits workspaces where a label
   names the part of the system a ticket touches. A ticket uses its label mapping when all of
   its mapped labels point at the same project. If they disagree, the plugin says so and falls
   through to the next kind.
2. **Linear project.** Remembered when you start an agent.
3. **Team.** Remembered when you start an agent on a ticket that has no project.

4. **Name.** A Paseo project whose name matches the Linear project name, but only when exactly
   one matches.
5. **Latest used.** The project and base branch of your most recent launch.

So without a manual label mapping, a ticket opens in the repository last used for its Linear
project or team, and otherwise in the repository you used last. A choice you make by hand is never overridden.
A launch decided by a label mapping does not also save a project mapping. The same view lists
the remembered project and team mappings and can forget any of them. Mappings are stored per
host in `settings.json`.

## Agent access to Linear

Agents started from a ticket get a `linear_ticket` MCP server (on by default, **Settings →
Agent access to Linear** turns it off). Its tools act only on the ticket the agent started from:

- `get_ticket` — fresh title, description, status, the team's workflow states, comments, links;
- `add_comment` — post a Markdown comment;
- `set_status` — move to another state of the ticket's team by name (canceled and duplicate
  states are left to people);
- `link_url` — attach an https link, such as the pull request.

The launch prompt tells the agent to comment when it starts and finishes, link its pull request
and move the ticket to review; custom templates can place that note with `{{linear_access}}`,
and it is appended when they do not. The server is a dependency-free script written to
`$PASEO_HOME/linear-tickets/ticket-mcp-<hash>.mjs` and run with the daemon's own Node runtime
(the desktop app's bundled runtime included), so it does not depend on `node` being on the
agent's PATH. If the selected provider reports that it cannot load MCP servers, the launch
returns a warning, since that agent has no Linear tools.
The agent configuration carries only that path and the issue ID; the server reads the key at
call time from `LINEAR_API_KEY` or the saved connection, so it needs a key with write access.
Agents run as the same user as the daemon, so this scopes the tools, not the key: an agent
that reads the credentials file directly is not prevented from using it. When the host sets
`LINEAR_API_KEY` in the daemon's environment, agents and their MCP servers may inherit it, so
an agent that reads its own environment can see the key; prefer the saved connection if that
matters to you.

## Settings

The **Settings** menu (gear icon in the header, next to the connection and refresh
buttons) holds the plugin's per-host settings:

- **Ticket status** — optionally mark the ticket In Progress when the agent starts
  (off by default; see below).
- **Tickets shown** — include completed, canceled and duplicated tickets in the list
  and the status counts (off by default, keeping the list focused on open work).
- **Repository mappings**: map labels to Paseo projects, and review the remembered project
  and team mappings (see above).
- **Default prompt** — replace the built-in launch prompt with a template (below).

The last successful model, mode, and reasoning choices, and the host the last agent started
on, are stored in the same per-host settings file. They update automatically and do not need a separate settings toggle.

## Customizing the launch prompt

Every launch starts from the built-in default prompt: work on the ticket in the current
workspace, respect the repository's instructions, and treat the snapshot as data, not as
authority. You can replace it with your own template under **Default prompt** in the
plugin's **Settings** (gear icon in the header) — for example to have the agent list a
plan before coding, run the test suite, or open a pull request in a specific format.

Placeholders are substituted at launch time:

- `{{ticket}}` — the ticket's ID and title
- `{{instructions}}` — the per-launch "A little extra direction" text
- `{{context}}` — the ticket snapshot (required; a template without it is rejected)

Templates are limited to 8,000 characters, stored per host with the other plugin settings,
and apply to new agents only. **Reset to built-in** restores the default. The per-launch
instructions field and the 200,000-character context limit apply as before.

`{{linear_access}}` places the note about Linear access: with **Agent access to Linear** on,
the agent is told to use its ticket tools; with it off, not to write to Linear. A template
without the placeholder gets the note appended. Templates saved from the built-in default
before 0.4.0 contain the old sentence "Do not post comments or change Linear status unless
the user explicitly asks."; that sentence is treated as the placeholder, so the toggle
decides rather than the saved wording.

## Marking tickets In Progress

By default the plugin never changes Linear. When you switch on **Mark the ticket In
Progress when the agent starts** in the plugin's **Settings** (gear icon in the
header), a launch also moves the ticket
into its team's started state — the state named *In Progress* when the team has one,
otherwise the first started state in the team's workflow. Tickets already in a started
state are left as they are, and a team without a started state never produces a write.
The choice is saved per host and needs Linear's write permission. If the change cannot
be made, the agent still starts and the failure appears as a warning with the result.
The transition is made just before the agent is created, so with agent access to Linear on,
any status change the agent makes itself always comes after it.

## Connection storage

The API-key form stores the key on the daemon host in
`$PASEO_HOME/linear-tickets/credentials.json` (default:
`~/.paseo/linear-tickets/credentials.json`). The directory is owner-only and the
file uses mode `0600`; it is a plaintext credential, not an OS keychain entry.
`LINEAR_API_KEY` takes precedence over a saved key. Disconnect removes the saved
key; environment keys must be removed from the daemon environment followed by a
restart. All clients connected to this host share the same Linear account. Saved
default-prompt templates live next to the key in `settings.json` with the same
permission pattern. The ticket snapshot cache lives in `cache.json` with the same
private permissions; its credential scope is a one-way hash, never the API key itself.

The plugin talks directly to Linear's official [GraphQL API](https://linear.app/developers/graphql)
at `https://api.linear.app/graphql`. Its queries are read-only; the only write is the
optional In Progress transition made when a launch is explicitly opted in. Only the
server contacts Linear. The key is never added to ticket context, agent configuration,
or agent labels.

Repeated launch requests reuse their result for the lifetime of the loaded plugin.
If agent creation returns an uncertain failure, the same request is not retried
automatically: check the project's workspaces and agent list before reopening the ticket to
start again. This retry cache does not survive a plugin or daemon restart.

## Validation

`npm run typecheck` checks both entrypoints against Paseo's SDK. `npm test` covers
GraphQL response parsing, pagination, label-group and customer filters, the board's columns,
label, recent and repository mappings, saved list views, context preservation, prompt template rendering
and validation, credential and settings persistence, ticket retrieval, state-transition
resolution and failure handling, and agent creation/retries with mocked Linear and Paseo
calls.
Live account authentication and agent execution require your configured host and key.
