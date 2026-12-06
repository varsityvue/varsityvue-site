"use client";
import { useEffectEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { RefreshCw, SlidersHorizontal, Search, Star } from "lucide-react";
import {
  parseWeeklyParams,
  weeklyUrl as collectionUrl,
  selectWeeklyGames,
  isFollowed,
  weekDateLabel,
  weeklyStatusValue,
  weeklyStatusLabel,
  applyWeeklyStatus,
  updateWeeklyParams,
  weeklyAppliedRefinements,
  type WeeklyGame,
  type WeeklyParams,
} from "@/lib/unified-games";
import { supersededLiveUpdate, nextFreshnessDeadline, getGamePresentation } from "@/lib/game-presentation";
import { toDiscoveryGame } from "@/lib/game-location";
import { pilotGate, NEARBY_RADII, PILOT_SEASON } from "@/lib/game-discovery";
import type { GeographicPoint } from "@/lib/geo-distance";
import type { SchoolCenter } from "@/types/game-location";
import WeeklyGameRow from "./WeeklyGameRow";
import WeeklyNearbyControls from "./WeeklyNearbyControls";

import CoverageMeasurementChoice from "./CoverageMeasurementChoice";
import {useCoverageEpisode} from "./useCoverageEpisode";
import {buildWeeklySearchSummary} from "@/lib/coverage-demand-summary";
import type {CenterSource} from "@/types/coverage-demand";

type Props = {
  route?: "/games" | "/scoreboard";
  games: WeeklyGame[];
  initialParams: WeeklyParams;
  centers: SchoolCenter[];
  followedSlugs: string[];
  pendingIds: string[];
  signedIn: boolean;
  followFailed: boolean;
  pendingFailed: boolean;
  scoreLoadStatus: string;
  fetchedAt: string;
};
export default function WeeklyGamesExplorer(props: Props) {
  const route = props.route ?? "/games";
  const weeklyUrl = (params: WeeklyParams, updates: Partial<WeeklyParams> = {}) => collectionUrl(params, updates, route);
  const [games, setGames] = useState(props.games),
    [params, setParams] = useState(props.initialParams),
    [now, setNow] = useState(props.fetchedAt),
    [fetchedAt, setFetchedAt] = useState(
      props.scoreLoadStatus === "failed" ? "" : props.fetchedAt,
    ),
    [loadStatus, setLoadStatus] = useState(props.scoreLoadStatus),
    [busy, setBusy] = useState(false),
    [offline, setOffline] = useState(false),
    [error, setError] = useState(""),
    [center, setCenter] = useState<(GeographicPoint & {source: CenterSource}) | null>(null),
    [heldIds, setHeldIds] = useState<string[] | null>(null),
    [showAll, setShowAll] = useState(false),
    [seasonNotice, setSeasonNotice] = useState("");
  const request = useRef<AbortController | null>(null),
    generation = useRef(0),
    selectedTab = useRef<HTMLAnchorElement | null>(null);
  const followed = useMemo(
      () => new Set(props.followedSlugs),
      [props.followedSlugs],
    ),
    pending = useMemo(() => new Set(props.pendingIds), [props.pendingIds]);
  const gate =
    params.week !== "all" && Number(params.season) === PILOT_SEASON
      ? pilotGate(
          games.map((g) => toDiscoveryGame(g, g.locationInfo)),
          Number(params.week),
        )
      : { enabled: false, total: 0, unresolved: 0 };
  const matched = selectWeeklyGames(
    games,
    params,
    followed,
    new Date(now),
    gate.enabled ? center : null,
  );
  const heldRows = heldIds
    ? heldIds.flatMap((id) => {
        const g = games.find((g) => g.id === id);
        const current = matched.find((r) => r.game.id === id);
        if (g && params.filter === "live" && getGamePresentation(g, new Date(now)).freshness === "stale") return [];
        return g ? [current ?? { game: g, distance: undefined }] : [];
      })
    : matched;
  // A verified resumption must re-enter a LIVE-only view even when other rows are held.
  const rows = heldIds && params.filter === "live"
    ? [...heldRows, ...matched.filter(({ game }) => !heldIds.includes(game.id))]
    : heldRows;
  const coverageSnapshot = useMemo(() => ({games, heldIds, now}), [games, heldIds, now]);
  const coverage = useCoverageEpisode(center, JSON.stringify([params.season, params.week, params.mode, params.radius, params.q, params.filter, params.classification, params.district, params.following, params.current, params.verified]), coverageSnapshot,
    () => center && gate.enabled ? buildWeeklySearchSummary(games, center, center.source, params, followed, new Date(now), rows.map(r => r.game), heldIds !== null) : null);
  const matchedIds = new Set(matched.map((r) => r.game.id));
  const changed =
    heldIds !== null &&
    (heldIds.length !== matched.length ||
      heldIds.some((id, i) => matched[i]?.game.id !== id));
  const your =
    params.mode === "all"
      ? rows.filter((r) => isFollowed(r.game, followed))
      : [];
  const other =
    params.mode === "all"
      ? rows.filter((r) => !isFollowed(r.game, followed))
      : rows;
  const url = weeklyUrl(params);
  const refinements = weeklyAppliedRefinements(params);
  const unavailableEmpty = rows.length === 0 && Boolean(error || loadStatus === "failed" || (params.following && props.followFailed));
  const active = games.some(
    (g) =>
      String(g.season) === params.season &&
      (params.week === "all" || String(g.week) === params.week) &&
      // Preserve the existing refresh cadence for resumptions without counting stale games as LIVE.
      ((g.status === "live" && g.publicScoreVerified) || getGamePresentation(g, new Date(now)).kind === "kickoff_window"),
  );
  const displayNow = new Date(now);
  // Anchor elapsed time to the server snapshot, even offline or with a skewed device clock.
  useEffect(() => {
    const anchor = Date.parse(fetchedAt || props.fetchedAt);
    const started = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const current = anchor + performance.now() - started;
      setNow(new Date(current).toISOString());
      const deadline = nextFreshnessDeadline(games, current);
      if (deadline !== null) timer = setTimeout(schedule, Math.ceil(deadline - current));
    }
    schedule();
    return () => clearTimeout(timer);
  }, [games, fetchedAt, props.fetchedAt]);
  function update(updates: Partial<WeeklyParams>, replace = false) {
    const next = updateWeeklyParams(params, updates);
    generation.current++;
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setError("");
    setHeldIds(null);
    if (
      next.week !== params.week ||
      next.season !== params.season ||
      next.mode !== params.mode
    ) {
      coverage.finish();
      setCenter(null);
      setShowAll(false);
    }
    setParams(next);
    window.history[replace ? "replaceState" : "pushState"](
      null,
      "",
      weeklyUrl(next) + window.location.hash,
    );
  }
  async function refresh() {
    if (request.current || document.hidden || !navigator.onLine) return;
    const controller = new AbortController();
    request.current = controller;
    const id = ++generation.current;
    setBusy(true);
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("/api/games/snapshot", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("unavailable");
      const data = (await response.json()) as {
        games: WeeklyGame[];
        fetchedAt: string;
        scoreLoadStatus: string;
      };
      if (id !== generation.current) return;
      if (
        !Array.isArray(data.games) ||
        !Number.isFinite(Date.parse(data.fetchedAt)) ||
        !["primary", "fallback"].includes(data.scoreLoadStatus)
      )
        throw new Error("invalid");
      setHeldIds((old) => old ?? rows.map((r) => r.game.id));
      const previous = new Map(games.map(game => [game.id, game]));
      setGames(data.games.map(game => {
        const current = previous.get(game.id);
        return current && supersededLiveUpdate(current, game) ? current : game;
      }));
      setNow(data.fetchedAt);
      setFetchedAt(data.fetchedAt);
      setLoadStatus(data.scoreLoadStatus);
      setError("");
    } catch {
      if (id === generation.current)
        setError(
          "Scores could not be refreshed. Keeping the last available scores and attribution. Retry when connected.",
        );
    } finally {
      clearTimeout(timeout);
      if (id === generation.current) {
        request.current = null;
        setBusy(false);
      }
    }
  }
  const refreshFromEvent = useEffectEvent(refresh);
  const finishCoverageFromEvent = useEffectEvent(coverage.finish);
  useEffect(() => {
    const restore = () => {
      // A pending Next router commit can otherwise overwrite a rapid Back/Forward
      // traversal. Re-sync its canonical URL through the supported history API;
      // preserve the exact restored query/hash without adding an entry or a read.
      const restoredHref = window.location.href;
      window.history.replaceState(null, "", restoredHref);
      generation.current++;
      request.current?.abort();
      request.current = null;
      setBusy(false);
      setHeldIds(null);
      finishCoverageFromEvent();
      setCenter(null);
      setParams(
        parseWeeklyParams(
          { ...Object.fromEntries(new URLSearchParams(location.search)), ...(route === "/scoreboard" ? { intent: "scores" } : {}) },
          props.games,
          new Date(props.fetchedAt),
        ),
      );
    };
    const fragment = () => {
      const hash = location.hash;
      const raw: Record<string, string> = { ...Object.fromEntries(new URLSearchParams(location.search)), ...(route === "/scoreboard" ? { intent: "scores" } : {}) };
      let next = parseWeeklyParams(raw, props.games, new Date(props.fetchedAt));
      if (["#live-now", "#final-scores", "#upcoming"].includes(hash)) {
        const filter =
          hash === "#live-now"
            ? "live"
            : hash === "#final-scores"
              ? "completed"
              : "upcoming";
        if (!raw.week) {
          const candidates = selectWeeklyGames(
            props.games,
            { ...next, week: "all", filter, current: false, verified: false },
            new Set(),
            new Date(props.fetchedAt),
          );
          next = {
            ...next,
            week: String(candidates[0]?.game.week ?? next.week),
          };
        }
        next = { ...next, filter, current: false, verified: false };
      }
      if (hash === "#nearby-games") next = { ...next, mode: "nearby" };
      setParams(next);
      const normalizedHash = [
        "#live-now",
        "#final-scores",
        "#upcoming",
        "#nearby-games",
      ].includes(hash)
        ? "#all-matchups"
        : hash;
      window.history.replaceState(null, "", collectionUrl(next, {}, route) + normalizedHash);
    };
    fragment();
    window.addEventListener("popstate", restore);
    window.addEventListener("hashchange", fragment);
    return () => {
      window.removeEventListener("popstate", restore);
      window.removeEventListener("hashchange", fragment);
      // Invalidate the current request at unmount, rather than a captured generation.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      generation.current++;
      request.current?.abort();
      setCenter(null);
    };
  }, [props.games, props.fetchedAt, route]);
  useEffect(() => {
    selectedTab.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [params.week, params.season]);
  useEffect(() => {
    const resume = () => {
      setOffline(!navigator.onLine);
      if (!document.hidden && navigator.onLine) void refreshFromEvent();
    };
    const pause = () => {
      setOffline(!navigator.onLine);
      if (document.hidden || !navigator.onLine) {
        generation.current++;
        request.current?.abort();
        request.current = null;
        setBusy(false);
      }
    };
    if (!navigator.onLine) pause();
    const visibility = () => (document.hidden ? pause() : resume());
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("online", resume);
    window.addEventListener("offline", pause);
    const timer = active ? setInterval(resume, 30000) : null;
    return () => {
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", pause);
    };
  }, [active]);
  const weeks = [
    ...new Set(
      games
        .filter(
          (g) =>
            String(g.season) === params.season &&
            g.week !== undefined &&
            g.gameType !== "bye",
        )
        .map((g) => String(g.week)),
    ),
  ].sort((a, b) => Number(a) - Number(b));
  if (params.week !== "all" && !weeks.includes(params.week)) {
    weeks.push(params.week);
    weeks.sort((a, b) => Number(a) - Number(b));
  }
  function weekLabel(week: string) {
    if (week === "all") return "All weeks";
    const slate = games.filter(g => String(g.season) === params.season && String(g.week) === week && g.gameType !== "bye");
    const rounds = new Set(slate.map(g => g.playoff?.round));
    if (slate.length && slate.every(g => g.gameType === "playoff") && rounds.size === 1) {
      const round = [...rounds][0];
      if (round) return round === "Regional Final" ? "Regional Finals" : round === "Regional Semifinal" ? "Regional Semifinals" : round === "State Semifinal" ? "State Semifinals" : round;
    }
    return `Week ${week}`;
  }
  const seasons = [
    ...new Set([...games.map((g) => String(g.season)), params.season]),
  ]
    .sort()
    .reverse();
  const classes = [
    ...new Set(
      games
        .filter((g) => String(g.season) === params.season)
        .map((g) => g.classification),
    ),
  ].sort();
  function navigation(
    e: React.MouseEvent<HTMLAnchorElement>,
    updates: Partial<WeeklyParams>,
  ) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return;
    e.preventDefault();
    update(updates);
  }
  // Group only contiguous dates: preserve live-first, nearby distance and held refresh ordering.
  function dateGroups(items: typeof rows) {
    const groups: { label: string; rows: typeof rows }[] = [];
    for (const item of items) {
      const kickoff = item.game.kickoff;
      const date = kickoff ? new Date(kickoff.includes("T") ? kickoff : kickoff + "T12:00:00Z") : null;
      const label = date && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en-US", {weekday:"long", month:"long", day:"numeric", timeZone: kickoff?.includes("T") ? "America/Chicago" : "UTC"}).format(date) : "Date TBD";
      const last = groups.at(-1);
      if (last?.label === label) last.rows.push(item);
      else groups.push({label, rows:[item]});
    }
    return groups;
  }
  function row(r: (typeof rows)[number]) {
    return (
      <WeeklyGameRow
        key={r.game.id}
        game={r.game}
        now={displayNow}
        returnUrl={url}
        pending={pending.has(r.game.id)}
        followed={isFollowed(r.game, followed)}
        distance={r.distance}
        onNearbySelection={params.mode === "nearby" && center ? coverage.select : undefined}
        moved={
          !matchedIds.has(r.game.id) &&
          getGamePresentation(r.game, displayNow).kind === "verified_final"
        }
      />
    );
  }
  return (
    <section
      id="all-matchups"
      className="weekly-browser"
      data-mode={params.mode}
      aria-label="Weekly games and scores"
    >
      <div className="weekly-heading">
        <div>
          <h1>Games &amp; Scores</h1>
          <p>Texas high school football · {params.season}</p>
        </div>
        <form action={route} method="get" className="weekly-season">
          {[...new URLSearchParams(url.split("?")[1])]
            .filter(([key]) => !["season", "week"].includes(key))
            .map(([key, value]) => (
              <input key={key} type="hidden" name={key} value={value} />
            ))}
          <label className="sr-only" htmlFor="weekly-season">
            Season
          </label>
          <select
            id="weekly-season"
            name="season"
            className="weekly-control"
            value={params.season}
            onChange={(e) => {
              const next = parseWeeklyParams(
                {
                  ...Object.fromEntries(new URLSearchParams(url.split("?")[1])),
                  season: e.target.value,
                  week:
                    params.week === "all" ||
                    games.some(
                      (g) =>
                        String(g.season) === e.target.value &&
                        String(g.week) === params.week,
                    )
                      ? params.week
                      : undefined,
                },
                games,
                displayNow,
              );
              setSeasonNotice(
                next.week !== params.week
                  ? `Week ${params.week} is unavailable in ${next.season}. Selected ${next.week === "all" ? "All weeks" : `Week ${next.week}`}.`
                  : "",
              );
              update({ season: next.season, week: next.week });
            }}
          >
            {seasons.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <noscript>
            <button type="submit" className="weekly-control">
              Apply season
            </button>
          </noscript>
        </form>
      </div>
      {seasonNotice && (
        <p role="status" className="weekly-notice">
          {seasonNotice}
        </p>
      )}
      <nav className="weekly-tabs" aria-label="Schedule weeks">
        {[...weeks, "all"].map((w) => (
          <a
            key={w}
            ref={w === params.week ? selectedTab : undefined}
            href={weeklyUrl(params, { week: w })}
            onClick={(e) => navigation(e, { week: w })}
            aria-current={w === params.week ? "page" : undefined}
          >
            {" "}
            {weekLabel(w)}
          </a>
        ))}
      </nav>
      <p className="weekly-date">
        {weekLabel(params.week)} ·{" "}
        {weekDateLabel(games, params.season, params.week)}
      </p>
      <nav className="weekly-mode" aria-label="Discovery mode">
        {(["all", "nearby"] as const).map((mode) => (
          <a
            key={mode}
            href={weeklyUrl(params, { mode })}
            onClick={(e) => navigation(e, { mode })}
            aria-current={mode === params.mode ? "page" : undefined}
          >
            {mode === "all" ? "All Games" : "Near Me"}
          </a>
        ))}
      </nav>
      <nav className="flex flex-wrap gap-2 py-2" aria-label="Quick game status">
        {([["all", "All"], ["live", "Live"], ["upcoming", "Upcoming"], ["completed", "Finals"]] as const).map(([filter, label]) => <a key={filter} href={weeklyUrl(params, applyWeeklyStatus(params, filter))} onClick={e => navigation(e, applyWeeklyStatus(params, filter))} aria-current={params.filter === filter && !params.current && !params.verified ? "page" : undefined} className={`flex min-h-11 flex-1 items-center justify-center rounded-lg border px-2 text-xs font-bold ${params.filter === filter && !params.current && !params.verified ? "border-[var(--vv-primary)] bg-[var(--vv-primary)] text-white" : "border-white/15 bg-white/5 text-white/75"}`}>{label}</a>)}
        <a href={weeklyUrl(params, {following: !params.following})} onClick={e => navigation(e, {following: !params.following})} aria-label={params.following ? "Show all teams" : "Show my teams"} aria-current={params.following ? "true" : undefined} className={`flex min-h-11 items-center gap-1 rounded-lg border px-2 text-xs font-bold ${params.following ? "border-[var(--vv-primary)] bg-[var(--vv-primary)]" : "border-white/15 bg-white/5"}`}><Star size={15} aria-hidden="true" />My Teams</a>
      </nav>
      <div className="weekly-toolbar">
      <form
        className="weekly-search"
        action={route}
        method="get"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          update({
            q: String(data.get("q") ?? "")
              .trim()
              .slice(0, 200),
          });
        }}
      >
        {[...new URLSearchParams(url.split("?")[1])]
          .filter(([k]) => k !== "q")
          .map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
        <label className="sr-only" htmlFor="weekly-search">
          Search schools, aliases, venue, city or week
        </label>
        <input
          id="weekly-search"
          key={params.q}
          name="q"
          type="search"
          defaultValue={params.q}
          maxLength={200}
          placeholder="Search schools, venues…"
        />
        <button className="weekly-control" type="submit">
          <Search size={16} aria-hidden="true" /><span className="sr-only">Search</span>
        </button>
      </form>
        <details className="weekly-filters">
          <summary aria-label={refinements.length ? `Filters, ${refinements.length} active ${refinements.length === 1 ? "refinement" : "refinements"}` : "Filters"}>
            <SlidersHorizontal size={15} aria-hidden="true" className="mr-1 inline-block align-text-bottom" />Filters{refinements.length ? ` · ${refinements.length}` : ""}
          </summary>
          <form
            action={route}
            method="get"
            onSubmit={(e) => {
              e.preventDefault();
              const panel = e.currentTarget.closest("details");
              panel?.removeAttribute("open");
              panel?.querySelector("summary")?.focus();
              const d = new FormData(e.currentTarget);
              update({
                ...applyWeeklyStatus(params, String(d.get("filter") ?? "all")),
                classification: String(d.get("classification") ?? ""),
                district: d.has("district"),
                following: d.has("following"),
                radius: Number(d.get("radius") ?? 50),
              });
            }}
          >
            {[...new URLSearchParams(url.split("?")[1])]
              .filter(
                ([k]) =>
                  ![
                    "filter",
                    "classification",
                    "district",
                    "following",
                    "radius",
                    "state",
                    "result",
                  ].includes(k),
              )
              .map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
              ))}
            <label className="weekly-label">
              Game status
              <select name="filter" className="weekly-control" key={`${params.filter}-${params.current}-${params.verified}`} defaultValue={weeklyStatusValue(params)}>
                {(params.current || params.verified) && <option value={weeklyStatusValue(params)}>{weeklyStatusLabel(params)} (legacy)</option>}
                <option value="all">All</option><option value="live">LIVE</option><option value="upcoming">Upcoming</option><option value="completed">Completed</option>
              </select>
            </label>
            <label className="weekly-label">
              Classification
              <select
                name="classification"
                className="weekly-control"
                key={params.classification}
                defaultValue={params.classification}
              >
                <option value="">All classifications</option>
                {params.classification && !classes.includes(params.classification) && <option value={params.classification}>{params.classification} (not listed in this season)</option>}
                {classes.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="weekly-check">
              <input
                type="checkbox"
                name="district"
                value="1"
                key={`d${params.district}`}
                defaultChecked={params.district}
              />
              District games only
            </label>
            <label className="weekly-check">
              <input
                type="checkbox"
                name="following"
                value="1"
                key={`f${params.following}`}
                defaultChecked={params.following}
              />
              Following only
            </label>
            <label className="weekly-label">
              Nearby radius
              <select
                name="radius"
                className="weekly-control"
                key={params.radius}
                defaultValue={params.radius}
              >
                {NEARBY_RADII.map((r) => (
                  <option key={r} value={r}>
                    {r} miles
                  </option>
                ))}
              </select>
            </label>
            <button className="weekly-control" type="submit">
              Apply filters
            </button>
          </form>
        </details>
      </div>
      {refinements.length > 0 && <nav className="weekly-location-buttons" aria-label="Applied refinements">
        {refinements.map(refinement => <a
          key={refinement.key}
          className="weekly-control"
          href={weeklyUrl(params, refinement.clear)}
          aria-label={`Clear ${refinement.label}`}
          onClick={event => {
            navigation(event, refinement.clear);
            if (event.defaultPrevented) document.querySelector<HTMLDetailsElement>(".weekly-filters")?.querySelector("summary")?.focus();
          }}
        >{refinement.label} <span aria-hidden="true">×</span></a>)}
      </nav>}
      {(params.current || params.verified) && (
        <p className="weekly-notice">
          Legacy link scope:{" "}
          {weeklyStatusLabel(params)}
          .{" "}
          <a
            href={weeklyUrl(params, { current: false, verified: false })}
            onClick={(e) => navigation(e, { current: false, verified: false })}
          >
            Remove legacy restrictions
          </a>
        </p>
      )}
      {params.mode === "nearby" && <CoverageMeasurementChoice choice={coverage.choice} choose={coverage.choose} />}
      {params.mode === "nearby" &&
        (gate.enabled ? (
          <WeeklyNearbyControls
            key={`${params.season}-${params.week}`}
            centers={props.centers}
            onCenter={(c) => {
              generation.current++;
              request.current?.abort();
              request.current = null;
              setBusy(false);
              coverage.finish();
              setCenter(c);
              setHeldIds(null);
            }}
          />
        ) : (
          <div className="weekly-notice weekly-nearby-state">
            <p>
              Near Me is unavailable for{" "}
              {params.week === "all" ? "All weeks" : `Week ${params.week}`}.
              {Number(params.season) === PILOT_SEASON && [7, 8, 9].includes(Number(params.week))
                ? " This slate does not currently have verified Nearby coverage."
                : " Supported weeks: 7, 8 and 9 of 2026."}
            </p>
            <a
              className="weekly-control"
              href={weeklyUrl(params, { mode: "all" })}
              onClick={(e) => navigation(e, { mode: "all" })}
            >
              Browse All Games
            </a>
          </div>
        ))}
      <noscript>
        {params.mode === "nearby" && <style>{`.weekly-location,.weekly-nearby-state,.weekly-consent-buttons,.weekly-refresh,.weekly-empty{display:none}`}</style>}
        <p className="weekly-notice">
          {params.mode === "nearby" ? <>Near Me needs JavaScript. <a className="underline" href={weeklyUrl(params, {mode: "all"})}>Browse All Games</a>; week links, search and filters still work.</> : "Nearby discovery and live refresh need JavaScript. All Games, week links and search forms remain available."}
        </p>
      </noscript>
      <div className="weekly-refresh">
        <div>
          <p aria-live="polite">
            {!unavailableEmpty && (params.mode === "all" || (gate.enabled && center)) && <>{matched.length} {matched.length === 1 ? "game" : "games"}{changed ? " · updates ready" : ""}{" · "}</>}{fetchedAt
              ? `Updated ${new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" }).format(new Date(fetchedAt))} CT`
              : "Live scores unavailable"}
          </p>
        </div>
        <button
          type="button"
          className="weekly-refresh-icon"
          aria-label={error || loadStatus === "failed" ? "Retry score refresh" : "Refresh scores"}
          title="Refresh scores"
          disabled={busy || offline}
          onClick={() => void refresh()}
        >
          <RefreshCw size={16} aria-hidden="true" className={busy ? "animate-spin" : ""} />
        </button>
      </div>
      {offline && (
        <p className="weekly-notice" role="status">
          Offline · refresh paused. Showing the last available snapshot; refresh
          resumes when connected.
        </p>
      )}
      {(error || loadStatus === "failed") && !(params.mode === "nearby" && offline) && (
        <p role="status" className="weekly-notice">
          {params.mode === "nearby" ? "Live scores are unavailable. Last available results remain; retry refresh." : error ||
            "Live scores could not be loaded. Scheduled information and repository results remain available."}
        </p>
      )}
      {loadStatus === "fallback" && (
        <p className="weekly-meta">
          Verified scores loaded through the fallback source. Contributor
          attribution is unavailable.
        </p>
      )}
      {props.followFailed && (
        <p className="weekly-notice">
          Your Teams could not be loaded. Browse All Games or{" "}
          <a href={url}>retry Your Teams</a>.
        </p>
      )}
      {props.pendingFailed && (
        <p className="weekly-notice">
          Pending report status is unavailable. Open a report to check its
          status.
        </p>
      )}
      {changed && (
        <div className="weekly-notice" role="status">
          The slate changed. Rows stay in place while you read.{" "}
          <button
            type="button"
            className="weekly-control"
            onClick={() => setHeldIds(null)}
          >
            Apply updates
          </button>
        </div>
      )}

      {params.mode === "all" && your.length > 0 && (
        <section className="weekly-section" aria-labelledby="your-teams">
          <h2 id="your-teams">
            Your Teams <span>{your.length}</span>
          </h2>
          <div className="weekly-game-list">
            {(showAll ? your : your.slice(0, 4)).map(row)}
          </div>
          {your.length > 4 && (
            <button
              className="weekly-control"
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll ? "Show fewer" : `Show all ${your.length}`}
            </button>
          )}
        </section>
      )}
      {params.mode === "all" && params.following && your.length === 0 && !props.followFailed && (
        <p className="weekly-follow-prompt">
          {followed.size
            ? "No followed matchups match this week and filters."
            : props.signedIn
              ? "Follow schools to see Your Teams first."
              : "Sign in and follow schools to see Your Teams first."}{" "}
          <Link prefetch={false} href={props.signedIn ? "/account" : "/login"}>
            {props.signedIn ? "Manage Your Teams" : "Sign in"} →
          </Link>
          {followed.size > 0 && (
            <>
              {" "}
              <a
                href={weeklyUrl(params, {
                  week: "all",
                  filter: "all",
                  q: "",
                  following: false,
                  current: false,
                  verified: false,
                })}
                onClick={(e) =>
                  navigation(e, {
                    week: "all",
                    filter: "all",
                    q: "",
                    following: false,
                    current: false,
                    verified: false,
                  })
                }
              >
                All weeks
              </a>
            </>
          )}
        </p>
      )}
      {other.length > 0 && (
        <section
          className="weekly-section"
          aria-label={params.mode === "nearby" ? "Nearby results" : "All Games"}
        >
          <h2>
            {params.mode === "nearby"
              ? "Nearby results"
              : your.length
                ? "More games"
                : "All Games"}
          </h2>
          {params.mode === "nearby" || heldIds !== null ? <div className="weekly-game-list">{other.map(row)}</div> : dateGroups(other).map((group, index) => <div key={`${group.label}-${index}`} className="mb-4"><h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-white/60">{group.label}</h3><div className="weekly-game-list">{group.rows.map(row)}</div></div>)}
        </section>
      )}
      {rows.length === 0 && !unavailableEmpty && (params.mode === "all" || (gate.enabled && center)) && (
        <div className="weekly-empty">
          <h2>
            {params.mode === "nearby" && !center
              ? "Choose a location to find games"
              : "No games match these filters"}
          </h2>
          <p>
            {params.mode === "nearby"
              ? "No nearby games match the current radius and filters. Review Filters or browse All Games."
              : "The selected week stays selected. Clear filters or search All weeks."}
          </p>
          {params.mode === "nearby" ? <div className="weekly-location-buttons"><button type="button" className="weekly-control" onClick={() => { const filters = document.querySelector<HTMLDetailsElement>(".weekly-filters"); if (filters) { filters.open = true; filters.querySelector("summary")?.focus(); } }}>Review Filters</button><a className="weekly-control" href={weeklyUrl(params, {mode: "all"})} onClick={(e) => navigation(e, {mode: "all"})}>Browse All Games</a></div> : <a
            className="weekly-control"
            href={weeklyUrl(params, {
              week: "all",
              mode: "all",
              q: "",
              filter: "all",
              classification: "",
              district: false,
              following: false,
              current: false,
              verified: false,
            })}
            onClick={(e) =>
              navigation(e, {
                week: "all",
                mode: "all",
                q: "",
                filter: "all",
                classification: "",
                district: false,
                following: false,
                current: false,
                verified: false,
              })
            }
          >
            Browse All weeks
          </a>}
        </div>
      )}
    </section>
  );
}
