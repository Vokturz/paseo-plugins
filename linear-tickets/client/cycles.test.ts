import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_LIST_FILTER, type CycleChoice } from "../shared/contracts";
import { cycleFilterLabel, cycleName, cyclePhase, cycleRange, cyclesByTeam, toggleCycle } from "./cycles";
import { dueTone, filterIssues, formatShortDate } from "./issue-list";
import { activeFilterCount } from "./label-tools";

const choice = (id: string, team: string, number: number, startsAt: string, extra: Partial<CycleChoice> = {}): CycleChoice =>
  ({ id, number, name: "", startsAt, endsAt: startsAt, team, teamKey: team.slice(0, 3).toUpperCase(), isActive: false, isNext: false, isPrevious: false, ...extra });

test("cycles are named by their name, else their number", () => {
  assert.equal(cycleName({ name: " Polish ", number: 7 }), "Polish");
  assert.equal(cycleName({ name: "", number: 42 }), "Cycle 42");
  assert.equal(cycleName({ name: "", number: null }), "Cycle");
});

test("a cycle range shows its last day, not the exclusive end", () => {
  const range = cycleRange({ startsAt: "2026-12-07T12:00:00", endsAt: "2026-12-21T00:00:00" });
  assert.match(range, /7/);
  assert.match(range, /20/);
  assert.equal(cycleRange({ startsAt: "", endsAt: "2026-12-21" }), "");
});

test("the cycle phase follows the dates", () => {
  const cycle = { startsAt: "2026-12-07T00:00:00Z", endsAt: "2026-12-21T00:00:00Z" };
  assert.equal(cyclePhase(cycle, Date.parse("2026-12-14T00:00:00Z")), "current");
  assert.equal(cyclePhase(cycle, Date.parse("2026-12-01T00:00:00Z")), "upcoming");
  assert.equal(cyclePhase(cycle, Date.parse("2026-12-21T00:00:00Z")), "past");
  assert.equal(cyclePhase({ startsAt: "", endsAt: "" }), "unknown");
});

test("cycle filters toggle, count, and label relative and listed cycles", () => {
  const once = toggleCycle(DEFAULT_LIST_FILTER, "active");
  assert.deepEqual(once.cycles, ["active"]);
  assert.equal(activeFilterCount(once), 1);
  assert.deepEqual(toggleCycle(once, "active").cycles, []);
  const choices = [choice("w-1", "Web", 7, "2026-12-07")];
  assert.equal(cycleFilterLabel("active", choices), "Current cycle");
  assert.equal(cycleFilterLabel("none", choices), "No cycle");
  assert.equal(cycleFilterLabel("w-1", choices), "WEB · Cycle 7");
  assert.equal(cycleFilterLabel("gone", choices), "Earlier cycle");
});

test("cycles group by team in start order", () => {
  const groups = cyclesByTeam([choice("w-2", "Web", 8, "2026-12-21"), choice("o-1", "Ops", 3, "2026-12-07"), choice("w-1", "Web", 7, "2026-12-07")]);
  assert.deepEqual(groups.map((group) => [group.team, group.cycles.map((item) => item.id)]), [["Ops", ["o-1"]], ["Web", ["w-1", "w-2"]]]);
});

test("search matches a ticket's cycle", () => {
  const issue = { id: "1", identifier: "OW-1", title: "A", url: "", status: "Todo", statusType: "", branchName: "", priority: "", dueDate: null, estimate: null, project: "", description: "", team: "", labels: [], updatedAt: "", createdAt: "", blockingCount: 0, blockedByCount: 0, cycle: { id: "c", number: 42, name: "Polish", startsAt: "", endsAt: "" } };
  assert.equal(filterIssues([issue], "polish", null, "updatedAt", "newest").length, 1);
  assert.equal(filterIssues([issue], "cycle 42", null, "updatedAt", "newest").length, 1);
});

test("short dates drop the year only within the current year", () => {
  const now = Date.parse("2026-12-14T12:00:00");
  assert.doesNotMatch(formatShortDate("2026-12-15", now), /2026/);
  assert.match(formatShortDate("2027-01-05", now), /2027/);
  assert.equal(formatShortDate("", now), "No date");
});

test("due dates are overdue once their day has passed, soon within three days", () => {
  const now = Date.parse("2026-12-14T12:00:00");
  assert.equal(dueTone("2026-12-13", now), "overdue");
  assert.equal(dueTone("2026-12-14", now), "soon");
  assert.equal(dueTone("2026-12-16", now), "soon");
  assert.equal(dueTone("2026-12-30", now), "later");
  assert.equal(dueTone(null, now), null);
});
