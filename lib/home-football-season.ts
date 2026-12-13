import { currentScheduleWeek } from "@/lib/game-discovery";
import { getGamePresentation } from "@/lib/game-presentation";
import type { HomepageFeature } from "@/lib/homepage-feature";
import { normalizePlayoffDivision } from "@/lib/playoff-division";
import { verifiedWinner } from "@/lib/playoff-bracket-advancement";
import championshipSchedule from "@/data/playoff-state-championships-2026.json";
import type { Game } from "@/types/platform";

const rounds = ["Bi-District", "Area", "Regional Semifinal", "Regional Final", "State Semifinal", "State Championship"] as const;
const titles = ["Bi-District", "Area Round", "Regional Semifinals", "Regional Finals", "State Semifinals", "State Championships"];
const centralDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" });
type Entry = { game: Game; presentation: ReturnType<typeof getGamePresentation> };

export type HomeFootballSeason = {
  phase: "regular" | "playoffs" | "gap" | "complete" | "offseason";
  season: number;
  title: string;
  description: string;
  games: Entry[];
  feature: HomepageFeature | null;
};

function kickoffDay(game: Game) {
  if (!game.kickoff?.includes("T")) return game.kickoff ?? "";
  const instant = new Date(game.kickoff);
  return Number.isFinite(+instant) ? centralDay.format(instant) : "";
}

export function homeFootballSeason(games: Game[], feature: HomepageFeature | null, now: Date, scoresAvailable = true): HomeFootballSeason {
  const today = centralDay.format(now);
  const year = Number(today.slice(0, 4));
  const season = today.slice(5, 7) < "08" ? year - 1 : year;
  const state: HomeFootballSeason = { phase: "regular", season, title: "", description: "", games: [], feature: null };
  if (season < year) return { ...state, phase: "offseason" };

  const football = games.filter(g => g.season === season && (!g.sport || g.sport === "football"));
  const playoffs = football.filter(g => g.gameType === "playoff" && g.playoff);
  const openingDay = playoffs.map(kickoffDay).filter(Boolean).sort()[0];
  // Begin on the Monday of the first published playoff week. UIL's published
  // 2026 opening week also covers the interval before any bracket is loaded.
  const openingWeek = openingDay ? new Date(openingDay + "T12:00:00Z") : null;
  if (openingWeek) openingWeek.setUTCDate(openingWeek.getUTCDate() - (openingWeek.getUTCDay() + 6) % 7);
  const start = openingWeek?.toISOString().slice(0, 10);
  const postseason = Boolean(start && today >= start) || (season === 2026 && today >= "2026-11-09");
  if (!postseason) {
    if (!feature?.active || feature.season !== season || feature.feature_type === "playoff_preview") return state;
    const regular = football.filter(g => g.gameType !== "playoff");
    const candidates = feature.feature_type === "game_of_the_week" ? regular.filter(g => g.id === feature.game_id) : regular;
    const week = currentScheduleWeek(candidates, now);
    if (week !== undefined && week === feature.week) state.feature = feature;
    return state;
  }

  const entries = playoffs.map(game => ({ game, presentation: getGamePresentation(game, now) }));
  const ordered = entries.sort((a, b) => (a.game.kickoff || "9999").localeCompare(b.game.kickoff || "9999"));
  const finals = ordered.filter(e => e.game.playoff?.round === "State Championship");
  const divisions = season === 2026 ? championshipSchedule.map(game => normalizePlayoffDivision(game.division)) :
    [...new Set(playoffs.map(g => normalizePlayoffDivision(g.playoff?.division)))];
  if (scoresAvailable && divisions.length && divisions.every(d => {
    const matches = finals.filter(e => normalizePlayoffDivision(e.game.playoff?.division) === d);
    return matches.length === 1 && Boolean(verifiedWinner(matches[0].game));
  })) return { ...state, phase: "complete", title: "State Champions", games: finals };

  const actionable = ordered.filter(e => ["verified_live", "kickoff_window", "scheduled"].includes(e.presentation.kind));
  const latest = Math.max(-1, ...ordered.filter(e => kickoffDay(e.game) && kickoffDay(e.game) <= today).map(e => rounds.indexOf(e.game.playoff!.round)));
  const active = actionable.find(e => e.presentation.authoritativeLive) ?? actionable.find(e => rounds.indexOf(e.game.playoff!.round) >= latest);
  const round = active?.game.playoff?.round ?? rounds[latest];
  const slate = ordered.filter(e => e.game.playoff?.round === round);
  const hasPending = slate.some(e => !["verified_final", "verified_exceptional", "cancelled"].includes(e.presentation.kind));
  if (round && (active || hasPending)) {
    const rank = (entry: Entry) => entry.presentation.authoritativeLive ? 0 :
      ["scheduled", "kickoff_window"].includes(entry.presentation.kind) ? 1 : 2;
    return { ...state, phase: "playoffs", title: titles[rounds.indexOf(round)], games: slate.sort((a, b) => rank(a) - rank(b)) };
  }
  const next = titles[Math.min(latest + 1, titles.length - 1)];
  return { ...state, phase: "gap", title: "Playoff Central", description: latest === rounds.length - 1
    ? "Championship results are being confirmed." : next + " schedules are being confirmed.",
    games: slate.filter(e => e.presentation.showScore).reverse().slice(0, 3) };
}
