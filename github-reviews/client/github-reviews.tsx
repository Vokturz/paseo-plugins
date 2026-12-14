import { ActionButton, Callout, Interactive, Skeleton, SurfaceHeader } from "./ui";
import type { PluginSurfaceProps } from "@getpaseo/plugin/client";
import { openExternalUrl, useRpc, useSettings } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, ScrollView, Text, View } from "react-native";
import { listReviewsRpc, PAGE_SIZE, POLL_INTERVAL_MS, type PullRequestScope, type ReviewFilter, type ReviewPage } from "../shared/contracts";
import { filterSettings } from "../shared/filters";
import { ListControls } from "./filters";
import { reviewerSettings } from "../shared/reviewer";
import { useReviewLaunch } from "./review-action";
import { PullRequestRow } from "./pull-request-row";
import { absoluteTime, relativeTime, searchPage } from "./list-presentation";
import { prKey } from "../shared/publication";
import { ReviewOutcomesProvider } from "./review-outcomes-provider";
import { tokensFor } from "./design";
import { ReviewPageCache } from "./review-page-cache";
import { loadRecovery } from "./load-recovery";

function message(error: unknown) { return error instanceof Error ? error.message : "Could not load pull requests. Try refreshing again."; }

export function GitHubReviewsSurface({ theme, layout, navigation, onOpenReviewer }: PluginSurfaceProps & { onOpenReviewer?: () => void }) {
  const list = useRpc(listReviewsRpc);
  const latestList = useRef(list);
  latestList.current = list;
  const [cache] = useState(() => new ReviewPageCache((input) => latestList.current(input)));
  const settings = useSettings(filterSettings);
  const reviewer = useSettings(reviewerSettings);
  const launcher = useReviewLaunch();
  const configured = reviewer.status === "ready" && Boolean(reviewer.values.provider && reviewer.values.model);
  const settingsRevision = settings.status === "ready" ? settings.revision : null;
  const [scope, setScope] = useState<PullRequestScope>("review-requested");
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
  const [result, setResult] = useState<ReviewPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [now, setNow] = useState(Date.now);
  const inFlight = useRef(false);
  const generation = useRef(0);
  const currentPage = useRef(1);
  const c = theme.colors;
  const [surfaceWidth, setSurfaceWidth] = useState(0);
  const compact = layout.compact || surfaceWidth < 680;
  const t = tokensFor(theme, { ...layout, compact });
  const recovery = error ? loadRecovery(error) : null;
  const visiblePRs = searchPage(result?.pullRequests ?? [], search);
  const visibleIds = new Set(visiblePRs.map((pr) => pr.id));

  const load = useCallback(async (page: number, refresh = false) => {
    if (inFlight.current || settingsRevision === null) return;
    const input = { page, scope, reviewFilter: scope === "created" ? "all" as const : reviewFilter };
    const cached = cache.read(input, settingsRevision);
    if (cached && !refresh) {
      currentPage.current = cached.page;
      setNow(Date.now());
      setResult(cached); setLoading(false); setError(null);
      return;
    }
    inFlight.current = true;
    const request = ++generation.current;
    setLoading(true);
    setError(null);
    try {
      const next = await cache.load(input, settingsRevision, refresh);
      if (generation.current !== request) return;
      currentPage.current = next.page;
      setNow(Date.now());
      setResult(next);
    } catch (error) {
      if (generation.current === request) setError(message(error));
    } finally {
      if (generation.current === request) {
        inFlight.current = false;
        setLoading(false);
      }
    }
  }, [cache, scope, reviewFilter, settingsRevision]);

  const resetView = (nextScope: PullRequestScope, nextFilter: ReviewFilter) => {
    generation.current++;
    inFlight.current = false;
    currentPage.current = 1;
    const cached = settingsRevision === null ? undefined : cache.read({ page: 1, scope: nextScope, reviewFilter: nextFilter }, settingsRevision);
    setResult(cached ?? null); setLoading(!cached && settingsRevision !== null);
    setError(null); setLinkError(null);
  };

  const switchScope = (next: PullRequestScope) => {
    if (next === scope) return;
    // Invalidate the previous view's response immediately, even before effect cleanup.
    resetView(next, reviewFilter);
    setScope(next);
  };

  const switchFilter = (next: ReviewFilter) => {
    if (next === reviewFilter) return;
    resetView(scope, next);
    setReviewFilter(next);
  };

  useEffect(() => {
    currentPage.current = 1;
    const cached = settingsRevision === null ? undefined : cache.read({ page: 1, scope, reviewFilter }, settingsRevision);
    setResult(cached ?? null);
    setError(null);
    setLoading(!cached && settingsRevision !== null);
    void load(1);
    return () => { generation.current++; inFlight.current = false; };
  }, [cache, load, settingsRevision]);

  // Keep the polling clock independent of view changes: switching a cached queue
  // neither restarts the timer nor triggers a fresh GitHub request.
  const currentLoad = useRef(load);
  currentLoad.current = load;
  useEffect(() => {
    const timer = setInterval(() => {
      if (AppState.currentState !== "background" && AppState.currentState !== "inactive") { setNow(Date.now()); void currentLoad.current(currentPage.current, true); }
    }, POLL_INTERVAL_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") { setNow(Date.now()); void currentLoad.current(currentPage.current, true); }
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  const openPR = async (url: string) => {
    setLinkError(null);
    try { await openExternalUrl(url); }
    catch { setLinkError("Could not open the pull request in your browser. Try again."); }
  };

  const button = (title: string, onPress: () => void, disabled = false, icon?: string) => (
    <ActionButton t={t} size="sm" title={title} onPress={onPress} disabled={disabled} icon={icon} />
  );
  const total = result ? `${result.totalCount}${result.incomplete || (result.reviewFilter === "outdated" && result.capped) ? "+" : ""}` : null;
  const notices = [
    result?.incomplete ? "GitHub returned partial search results. Refresh to try again." : "",
    result?.capped ? (result.reviewFilter === "outdated" ? "Only the first 1,000 reviewed PRs could be checked. Narrow your filters to check the rest; this count is a minimum." : "GitHub search exposes only the first 1,000 matches. The total includes additional pull requests.") : "",
    result?.projectWarning ?? "", result?.headWarning ?? "",
  ].filter(Boolean);

  return <ReviewOutcomesProvider revision={result?.fetchedAt}><ScrollView onLayout={({ nativeEvent }) => setSurfaceWidth(nativeEvent.layout.width)} keyboardShouldPersistTaps="handled" style={{ flex: 1, backgroundColor: c.surface0 }} contentContainerStyle={{ padding: compact ? 14 : 24, alignItems: "center" }}>
    <View style={{ width: "100%", maxWidth: 1100, gap: compact ? 14 : 16 }}>
      <SurfaceHeader t={t} caption="GitHub · Code review" title="GitHub reviews" icon="GitPullRequest" actions={<>
        {loading && <ActivityIndicator accessibilityLabel="Loading pull requests" size="small" color={c.foregroundMuted} />}
        {onOpenReviewer && <ActionButton t={t} title="Reviewer setup" icon="Bot" onPress={onOpenReviewer} />}
        <ActionButton t={t} title={loading ? "Refreshing…" : "Refresh"} icon="RefreshCw" iconOnly disabled={loading} onPress={() => void load(currentPage.current, true)} />
      </>} />

      <View accessibilityRole="tablist" accessibilityLabel="Pull request lists" style={{ flexDirection: "row", borderBottomWidth: 1, borderBottomColor: c.border }}>
        {([{ scope: "review-requested", title: "My reviews", icon: "GitPullRequest" }, { scope: "created", title: "Created by me", icon: "GitBranch" }] as const).map((tab) => {
          const selected = scope === tab.scope;
          return <Interactive t={t} key={tab.scope} accessibilityRole="tab" accessibilityLabel={tab.title} accessibilityState={{ selected }} onPress={() => switchScope(tab.scope)}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 7, minHeight: t.touchTarget + 4, paddingHorizontal: 12, marginBottom: -1, borderRadius: 0,
              flex: compact ? 1 : undefined, justifyContent: "center", borderBottomWidth: 2, borderBottomColor: selected ? c.foreground : "transparent", opacity: pressed ? 0.7 : 1 })}>
            <Icon name={tab.icon} size={13} color={selected ? c.foreground : c.foregroundMuted} />
            <Text style={{ ...t.cap, color: selected ? c.foreground : c.foregroundMuted, fontWeight: selected ? "700" : "600" }}>{tab.title}</Text>
            {selected && total !== null && <Text style={{ ...t.num, color: c.foreground }}>{total}</Text>}
          </Interactive>;
        })}
      </View>

      <ListControls t={t} settings={settings} showReviewFilter={scope === "review-requested"} reviewFilter={reviewFilter} onReviewFilter={switchFilter}
        search={search} onSearch={setSearch} searchSummary={search.trim() && result ? `${visiblePRs.length} of ${result.pullRequests.length} on this page` : ""} />

      {reviewer.status === "ready" && !configured && onOpenReviewer && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, padding: 12, borderWidth: 1, borderColor: c.border, borderLeftWidth: 2, borderLeftColor: c.foreground, borderRadius: t.radius.md }}>
        <Icon name="Bot" size={16} color={c.foreground} />
        <View style={{ flex: 1, minWidth: 200, gap: 2 }}>
          <Text style={t.strong}>Set up your reviewer</Text>
          <Text style={t.muted}>Choose a provider and model to start reviewing pull requests with an agent.</Text>
        </View>
        <ActionButton t={t} title="Set up reviewer" icon="ArrowRight" primary onPress={onOpenReviewer} />
      </View>}

      {result && <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6 }}>
        <Text style={t.cap}>@{result.login} · {total} {result.totalCount === 1 ? "open PR" : "open PRs"}{result.reviewFilter === "outdated" ? " with new commits" : ""}</Text>
        <Text accessibilityLabel={`Last refreshed ${absoluteTime(result.fetchedAt)}`} style={t.cap}>Updated {relativeTime(result.fetchedAt, now)}</Text>
      </View>}

      {(error || linkError) && <View accessibilityRole="alert" style={{ borderLeftWidth: 2, borderLeftColor: c.statusDanger, backgroundColor: c.surface1, borderRadius: t.radius.sm, padding: 12, gap: 6 }}>
        <Text style={{ color: c.statusDanger, fontSize: 13, fontWeight: "700" }}>{recovery?.title ?? linkError}</Text>
        {error && <Text style={{ ...t.muted, color: c.foreground }}>{error}</Text>}
        {recovery && <Text style={t.muted}>{recovery.detail}</Text>}
        {recovery?.command && <Text selectable style={{ ...t.mono, fontSize: 12 }}>{recovery.command}</Text>}
        {error && button("Retry loading", () => void load(currentPage.current, true), loading, "RefreshCw")}
        {error && linkError && <Text style={{ ...t.muted, color: c.statusDanger }}>{linkError}</Text>}
        {error && result && <Text style={t.muted}>Showing the last successful response. Refresh to try again.</Text>}
      </View>}

      {notices.map((notice) => <Callout key={notice} t={t} message={notice} />)}

      {loading && !result && <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading pull requests" accessibilityState={{ busy: true }} style={{ borderWidth: 1, borderColor: c.border, borderRadius: t.radius.md, overflow: "hidden" }}>
        {[0, 1, 2].map((index) => <View key={index} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ padding: 14, gap: 9, borderTopWidth: index ? 1 : 0, borderTopColor: c.border }}>
          <Skeleton t={t} width="70%" height={13} />
          <Skeleton t={t} width="40%" height={10} />
        </View>)}
      </View>}

      {result && result.pullRequests.length === 0 && <View style={{ borderWidth: 1, borderStyle: "dashed", borderColor: c.border, borderRadius: t.radius.md, paddingVertical: 32, paddingHorizontal: 16, alignItems: "center", gap: 8 }}>
        <Icon name={result.incomplete || result.capped ? "Search" : "CircleCheck"} size={20} color={c.foregroundMuted} />
        <Text style={{ ...t.heading, textAlign: "center" }}>{result.incomplete || (result.reviewFilter === "outdated" && result.capped) ? "No matches in this partial response" : result.page > 1 ? "No pull requests on this page" : scope === "created" ? "No open PRs created by you" : result.reviewFilter === "outdated" ? "No new commits since your reviews" : result.reviewFilter === "awaiting" ? "No pull requests awaiting your review" : result.reviewFilter === "reviewed" ? "No previously reviewed open PRs" : "No open PRs involving your review"}</Text>
        <Text style={{ ...t.muted, textAlign: "center", maxWidth: 460 }}>{result.page > 1 ? "The list may have changed. Go back to the previous page or refresh." : result.reviewFilter === "outdated" ? "No changed heads were found among the reviews checked. Refresh or widen the saved filters to check more pull requests." : "No open pull requests match this list and your saved filters. Try widening or clearing the filters."}</Text>
      </View>}

      {result && result.pullRequests.length > 0 && visiblePRs.length === 0 && <View style={{ padding: 16, gap: 8, borderWidth: 1, borderStyle: "dashed", borderColor: c.border, borderRadius: t.radius.md, alignItems: "flex-start" }}>
        <Text style={t.heading}>No matches on this page</Text>
        <Text style={t.muted}>Try another search, clear it, or use the page controls to check another page.</Text>
        {button("Clear search", () => setSearch(""), false, "X")}
      </View>}

      {result && result.pullRequests.length > 0 && <View style={{ display: visiblePRs.length ? "flex" : "none", borderWidth: 1, borderColor: c.border, borderRadius: t.radius.md, overflow: "hidden" }}>
        {result.pullRequests.map((pr) => <PullRequestRow key={pr.id} pr={pr} visible={visibleIds.has(pr.id)} first={visiblePRs[0]?.id === pr.id} now={now}
          match={result.projectsByRepository[pr.repository.toLowerCase()]} theme={theme} layout={{ ...layout, compact }}
          currentHead={result.headsByPr[prKey(pr.repository, pr.number)]} navigation={navigation} configured={configured}
          onOpenReviewer={onOpenReviewer} launcher={launcher} onOpenPR={() => void openPR(pr.url)} />)}
      </View>}

      {result && (result.page > 1 || result.nextPage) && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        {button("Previous", () => void load(result.page - 1), loading || result.page === 1, "ChevronLeft")}
        <Text style={t.cap}>Page {result.page} · {PAGE_SIZE} per page</Text>
        {button("Next", () => { if (result.nextPage) void load(result.nextPage); }, loading || !result.nextPage, "ChevronRight")}
      </View>}
      <Text style={t.muted}>Refreshes every minute while this view is open and the app is active. Sorted by most recently updated.</Text>
    </View>
  </ScrollView></ReviewOutcomesProvider>;
}
