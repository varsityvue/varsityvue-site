import { seasonReports, type SeasonReport } from "@/data/season-reports";
import { applySeasonReports } from "@/lib/season-reports";
import { gameStats } from "@/lib/all-game-stats";
import { getPlayerId, seasonAlias } from "@/lib/player-identity";
import { getPlayerProfile } from "@/lib/player-profiles";
import { getSchoolBySlug } from "@/lib/schools";
import { addOptionalStatTotal, compareOptionalStatsDescending } from "@/lib/stat-values";
import { getSchoolSeasonCategoryCompleteness, type AggregateStatCompleteness } from "@/lib/stat-completeness";

export { getPlayerId } from "@/lib/player-identity";

export type PlayerSeasonStats = {
  playerId: string;
  player: string;
  schoolSlug: string;
  season: number;
  gamesRecorded: number;
  rushing: { attempts: number; yards: number; touchdowns?: number; yardsPerCarry?: number };
  passing: { completions: number; attempts: number; yards: number; touchdowns?: number; interceptions?: number; completionPercentage?: number };
  receiving: { receptions: number; yards: number; touchdowns?: number; yardsPerReception?: number };
  completeness: {
    rushing: AggregateStatCompleteness;
    passing: AggregateStatCompleteness;
    receiving: AggregateStatCompleteness;
  };
};

export type RushingLeaderboardEntry = Pick<PlayerSeasonStats, "playerId" | "player" | "schoolSlug" | "season" | "gamesRecorded"> & { rushing: PlayerSeasonStats["rushing"]; completeness: AggregateStatCompleteness };
export type PassingLeaderboardEntry = Pick<PlayerSeasonStats, "playerId" | "player" | "schoolSlug" | "season" | "gamesRecorded"> & { passing: PlayerSeasonStats["passing"]; completeness: AggregateStatCompleteness };
export type ReceivingLeaderboardEntry = Pick<PlayerSeasonStats, "playerId" | "player" | "schoolSlug" | "season" | "gamesRecorded"> & { receiving: PlayerSeasonStats["receiving"]; completeness: AggregateStatCompleteness };

function round(value: number, decimals = 1) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function emptyPlayerSeasonStats({ playerId, player, schoolSlug, season }: { playerId: string; player: string; schoolSlug: string; season: number }): PlayerSeasonStats {
  return {
    playerId, player, schoolSlug, season, gamesRecorded: 0,
    rushing: { attempts: 0, yards: 0, touchdowns: 0, yardsPerCarry: 0 },
    passing: { completions: 0, attempts: 0, yards: 0, touchdowns: 0, interceptions: 0, completionPercentage: 0 },
    receiving: { receptions: 0, yards: 0, touchdowns: 0, yardsPerReception: 0 },
    completeness: {
      rushing: getSchoolSeasonCategoryCompleteness(schoolSlug, season, "rushing"),
      passing: getSchoolSeasonCategoryCompleteness(schoolSlug, season, "passing"),
      receiving: getSchoolSeasonCategoryCompleteness(schoolSlug, season, "receiving"),
    },
  };
}

export function getPlayerSeasonStats(season = 2026, reports: readonly SeasonReport[] = seasonReports): PlayerSeasonStats[] {
  const players = new Map<string, PlayerSeasonStats>();
  const gamesByPlayer = new Map<string, Set<string>>();

  function ensurePlayer(player: string, schoolSlug: string, explicitPlayerId?: string) {
    const rawId = explicitPlayerId ?? getPlayerId(schoolSlug, player, season);
    const alias = seasonAlias(rawId, season, reports);
    const playerId = alias?.playerId ?? rawId;
    const existing = players.get(playerId);
    if (existing) return existing;
    const created = emptyPlayerSeasonStats({ playerId, player: alias?.player ?? player, schoolSlug, season });
    players.set(playerId, created);
    gamesByPlayer.set(playerId, new Set<string>());
    return created;
  }

  for (const game of gameStats) {
    if (game.season !== season) continue;
    for (const line of game.rushing) {
      const player = ensurePlayer(line.player, line.schoolSlug, line.playerId);
      player.rushing.attempts += line.attempts; player.rushing.yards += line.yards; player.rushing.touchdowns = addOptionalStatTotal(player.rushing.touchdowns, line.touchdowns);
      gamesByPlayer.get(player.playerId)?.add(game.gameId);
    }
    for (const line of game.passing) {
      const player = ensurePlayer(line.player, line.schoolSlug, line.playerId);
      player.passing.completions += line.completions; player.passing.attempts += line.attempts; player.passing.yards += line.yards; player.passing.touchdowns = addOptionalStatTotal(player.passing.touchdowns, line.touchdowns); player.passing.interceptions = addOptionalStatTotal(player.passing.interceptions, line.interceptions);
      gamesByPlayer.get(player.playerId)?.add(game.gameId);
    }
    for (const line of game.receiving) {
      const player = ensurePlayer(line.player, line.schoolSlug, line.playerId);
      player.receiving.receptions += line.receptions; player.receiving.yards += line.yards; player.receiving.touchdowns = addOptionalStatTotal(player.receiving.touchdowns, line.touchdowns);
      gamesByPlayer.get(player.playerId)?.add(game.gameId);
    }
  }

  for (const player of players.values()) {
    player.gamesRecorded = gamesByPlayer.get(player.playerId)?.size ?? 0;
  }
  applySeasonReports(season, reports, players, ensurePlayer);
  for (const player of players.values()) {
    player.rushing.yardsPerCarry = player.rushing.attempts ? round(player.rushing.yards / player.rushing.attempts) : player.completeness.rushing.seasonReport ? undefined : 0;
    player.passing.completionPercentage = player.passing.attempts ? round((player.passing.completions / player.passing.attempts) * 100) : player.completeness.passing.seasonReport ? undefined : 0;
    player.receiving.yardsPerReception = player.receiving.receptions ? round(player.receiving.yards / player.receiving.receptions) : player.completeness.receiving.seasonReport ? undefined : 0;
  }
  return Array.from(players.values());
}

export function getPlayerSeasonStat(playerId: string, season = 2026, reports = seasonReports) {
  const resolvedId = seasonAlias(playerId, season, reports)?.playerId ?? playerId;
  const statisticalPlayer = getPlayerSeasonStats(season, reports).find((player) => player.playerId === resolvedId);
  if (statisticalPlayer) return statisticalPlayer;
  const profile = getPlayerProfile(playerId, season);
  if (!profile) return undefined;
  return emptyPlayerSeasonStats({ playerId: profile.playerId, player: profile.name, schoolSlug: profile.schoolSlug, season: profile.season });
}

function matchesScope(player: PlayerSeasonStats, schoolSlug?: string, districtId?: string) {
  if (schoolSlug && player.schoolSlug !== schoolSlug) return false;
  if (districtId) { const school = getSchoolBySlug(player.schoolSlug); if (!school || school.districtId !== districtId) return false; }
  return true;
}

export function getSchoolRushingLeaders(schoolSlug: string, season = 2026) { return getRushingLeaders({ season, schoolSlug }); }
export function getDistrictRushingLeaders(districtId: string, season = 2026) { return getRushingLeaders({ season, districtId }); }
export function getAreaRushingLeaders(season = 2026) { return getRushingLeaders({ season }); }

export function getRushingLeaders({ season = 2026, schoolSlug, districtId, minAttempts = 0, sortBy = "yards" }: { season?: number; schoolSlug?: string; districtId?: string; minAttempts?: number; sortBy?: "yards" | "touchdowns" | "yardsPerCarry" } = {}, reports = seasonReports): RushingLeaderboardEntry[] {
  return getPlayerSeasonStats(season, reports).filter((player) => matchesScope(player, schoolSlug, districtId) && player.rushing.attempts >= minAttempts).sort((a, b) => { const primary = compareOptionalStatsDescending(a.rushing[sortBy], b.rushing[sortBy]); return primary !== 0 ? primary : b.rushing.yards - a.rushing.yards; }).map(({ playerId, player, schoolSlug: slug, season: playerSeason, gamesRecorded, rushing, completeness }) => ({ playerId, player, schoolSlug: slug, season: playerSeason, gamesRecorded, rushing, completeness: completeness.rushing }));
}

export function getPassingLeaders({ season = 2026, schoolSlug, districtId, minAttempts = 0, sortBy = "yards" }: { season?: number; schoolSlug?: string; districtId?: string; minAttempts?: number; sortBy?: "yards" | "touchdowns" | "completionPercentage" } = {}, reports = seasonReports): PassingLeaderboardEntry[] {
  return getPlayerSeasonStats(season, reports).filter((player) => matchesScope(player, schoolSlug, districtId) && player.passing.attempts >= minAttempts).sort((a, b) => { const primary = compareOptionalStatsDescending(a.passing[sortBy], b.passing[sortBy]); return primary !== 0 ? primary : b.passing.yards - a.passing.yards; }).map(({ playerId, player, schoolSlug: slug, season: playerSeason, gamesRecorded, passing, completeness }) => ({ playerId, player, schoolSlug: slug, season: playerSeason, gamesRecorded, passing, completeness: completeness.passing }));
}

export function getReceivingLeaders({ season = 2026, schoolSlug, districtId, minReceptions = 0, sortBy = "yards" }: { season?: number; schoolSlug?: string; districtId?: string; minReceptions?: number; sortBy?: "yards" | "touchdowns" | "receptions" | "yardsPerReception" } = {}, reports = seasonReports): ReceivingLeaderboardEntry[] {
  return getPlayerSeasonStats(season, reports).filter((player) => matchesScope(player, schoolSlug, districtId) && player.receiving.receptions >= minReceptions).sort((a, b) => { const primary = compareOptionalStatsDescending(a.receiving[sortBy], b.receiving[sortBy]); return primary !== 0 ? primary : b.receiving.yards - a.receiving.yards; }).map(({ playerId, player, schoolSlug: slug, season: playerSeason, gamesRecorded, receiving, completeness }) => ({ playerId, player, schoolSlug: slug, season: playerSeason, gamesRecorded, receiving, completeness: completeness.receiving }));
}
