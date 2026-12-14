import type { CycleChoice, IssueCycle, ListFilter, RelativeCycle } from "../shared/contracts";

export const RELATIVE_CYCLE_OPTIONS: { value: RelativeCycle; label: string; short: string }[] = [
  { value: "active", label: "Current cycle", short: "Current" },
  { value: "next", label: "Next cycle", short: "Next" },
  { value: "previous", label: "Previous cycle", short: "Previous" },
  { value: "none", label: "No cycle", short: "None" },
];

/** "Polish" when the cycle is named, "Cycle 42" otherwise. */
export function cycleName(cycle: Pick<IssueCycle, "name" | "number">): string {
  const name = cycle.name.trim();
  if (name) return name;
  return cycle.number === null ? "Cycle" : `Cycle ${cycle.number}`;
}

/** "Dec 7 – Dec 21", or "" when either date is missing. */
export function cycleRange(cycle: Pick<IssueCycle, "startsAt" | "endsAt">): string {
  const start = new Date(cycle.startsAt), end = new Date(cycle.endsAt);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return "";
  // Linear ends a cycle at midnight of the day after its last day.
  const last = new Date(end.getTime() - 1);
  const format = (date: Date) => date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `${format(start)} – ${format(last)}`;
}

/** Where a ticket's cycle sits relative to now, for the row tag. */
export function cyclePhase(cycle: Pick<IssueCycle, "startsAt" | "endsAt">, now = Date.now()): "past" | "current" | "upcoming" | "unknown" {
  const start = Date.parse(cycle.startsAt), end = Date.parse(cycle.endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "unknown";
  return now < start ? "upcoming" : now >= end ? "past" : "current";
}

export function toggleCycle(filter: ListFilter, value: string): ListFilter {
  const cycles = filter.cycles ?? [];
  return { ...filter, cycles: cycles.includes(value) ? cycles.filter((item) => item !== value) : [...cycles, value] };
}

/** The chip text for one chosen cycle: a relative choice, a known cycle, or a cycle no longer listed. */
export function cycleFilterLabel(value: string, choices: CycleChoice[]): string {
  const relative = RELATIVE_CYCLE_OPTIONS.find((option) => option.value === value);
  if (relative) return relative.label;
  const cycle = choices.find((item) => item.id === value);
  if (!cycle) return "Earlier cycle";
  return `${cycle.teamKey || cycle.team} · ${cycleName(cycle)}`;
}

/** Cycles grouped by team, each group in start order. */
export function cyclesByTeam(choices: CycleChoice[]): { team: string; cycles: CycleChoice[] }[] {
  const groups = new Map<string, CycleChoice[]>();
  for (const cycle of choices) {
    const team = cycle.team || cycle.teamKey || "Team";
    groups.set(team, [...(groups.get(team) ?? []), cycle]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b))
    .map(([team, cycles]) => ({ team, cycles: [...cycles].sort((a, b) => a.startsAt.localeCompare(b.startsAt)) }));
}
