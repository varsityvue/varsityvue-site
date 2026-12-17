import { gameStats } from "@/lib/all-game-stats";
import { checkpoints2026, closeout2026, pendingIdentities, type SeasonReport, type SeasonPlayer } from "@/data/season-reports";
import { getPlayerId, seasonAlias } from "@/lib/player-identity";
import { getPlayerProfile } from "@/lib/player-profiles";
import type { PlayerSeasonStats } from "@/lib/player-stats";
import type { AggregateStatCompleteness } from "@/lib/stat-completeness";

const categories = ["passing", "rushing", "receiving"] as const;
type Category = typeof categories[number];

export function hasSeasonReport(player: PlayerSeasonStats) {
  return categories.some(key => player.completeness[key].seasonReport);
}

export function hasPlayerStats(player?: PlayerSeasonStats) {
  return !!player && (player.gamesRecorded > 0 || hasSeasonReport(player));
}

export function checkpointLabel(checkpointDate?: string) {
  if (!checkpointDate) return undefined;
  // The date is a game-date cutoff, not a UTC instant.
  const formatted = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${checkpointDate}T00:00:00Z`));
  return `Through ${formatted}`;
}

export function playerCheckpointLabel(player: PlayerSeasonStats) {
  return checkpointLabel(categories.map(key => player.completeness[key].seasonReport?.checkpointDate).find(Boolean));
}

export function coverageText(
  coverage: AggregateStatCompleteness,
  player: Pick<PlayerSeasonStats, "playerId" | "season">,
  category: Category,
) {
  const report = coverage.seasonReport;
  if (report) return `${checkpointLabel(report.checkpointDate) ?? "Season"} · ${report.gamesPlayed ?? "—"} GP`;
  // A dual-threat player's rushing appearances cannot stand in for passing games.
  const logs = gameStats.filter(g => g.season === player.season && g[category].some(line =>
    (line.playerId ?? getPlayerId(line.schoolSlug, line.player, g.season)) === player.playerId
  )).length;
  return `${logs} ${logs === 1 ? "log" : "logs"}`;
}

// A missing week can make the aggregate unknown even when another week proves a score.
function verifiedMinimum(player: PlayerSeasonStats, key: Category, field: "touchdowns" | "interceptions", reports: readonly SeasonReport[]) {
  let minimum = 0;
  for (const game of gameStats) {
    if (game.season !== player.season) continue;
    for (const line of game[key]) {
      if (line.schoolSlug !== player.schoolSlug) continue;
      const id = line.playerId ?? getPlayerId(line.schoolSlug, line.player, game.season);
      if ((seasonAlias(id, game.season, reports)?.playerId ?? id) !== player.playerId) continue;
      const count = field === "touchdowns" ? line.touchdowns : "interceptions" in line ? line.interceptions : undefined;
      if (count !== undefined) minimum += count;
    }
  }
  return minimum;
}

function validateLine(row: SeasonPlayer, key: Category, teamGames: number, player: PlayerSeasonStats, reports: readonly SeasonReport[]) {
  const line = row[key]!;
  const volume = "receptions" in line ? line.receptions : line.attempts;
  const previous = player[key];
  const oldVolume = "receptions" in previous ? previous.receptions : previous.attempts;
  const passing = key === "passing" ? row.passing : undefined;
  const invalid = (message: string) => { throw new Error(`${row.playerId} ${key}: ${message}`); };
  for (const [field, value] of Object.entries(line)) {
    if (value !== undefined && (!Number.isSafeInteger(value) || (field !== "yards" && value < 0))) {
      invalid(`invalid ${field}`);
    }
  }
  if (!Number.isSafeInteger(volume) || !Number.isSafeInteger(line.yards) ||
      (passing && !Number.isSafeInteger(passing.completions))) invalid("missing volume or yards");
  if (line.gamesPlayed !== undefined && (line.gamesPlayed > teamGames || (volume && !line.gamesPlayed))) {
    invalid("impossible games played");
  }
  // Preserve documented yardage without inventing an attempt or a YPC denominator.
  const yardageOnly = key === "rushing" && volume === 0 && line.yards !== 0 &&
    !!row.rushingYardageSource?.trim() && !!line.gamesPlayed;
  if ((!volume && line.yards !== 0 && !yardageOnly) || (line.touchdowns ?? 0) > (passing?.completions ?? volume) ||
      (passing && passing.completions + (passing.interceptions ?? 0) > volume)) invalid("impossible totals");
  if (!row.correctionNote?.trim() && (
    (line.gamesPlayed !== undefined && line.gamesPlayed < player.gamesRecorded) ||
    volume < oldVolume || (line.touchdowns !== undefined && line.touchdowns < (previous.touchdowns ?? verifiedMinimum(player, key, "touchdowns", reports))) ||
    (passing && (passing.completions < player.passing.completions ||
      volume - passing.completions < oldVolume - player.passing.completions ||
      (passing.interceptions !== undefined && passing.interceptions < (player.passing.interceptions ?? verifiedMinimum(player, "passing", "interceptions", reports)))))
  )) invalid("count below logs requires reviewed correction");
}

// Apply to freshly aggregated season objects only. Game rows and log counts are never inputs to the new totals.
export function applySeasonReports(
  season: number, reports: readonly SeasonReport[], players: Map<string, PlayerSeasonStats>,
  create: (player: string, schoolSlug: string, playerId: string) => PlayerSeasonStats,
) {
  if (season !== 2026) return;
  const schools = new Set<string>();
  const seen = new Set<string>();
  for (const report of reports) {
    const { schoolSlug, teamGames, through } = report;
    const checkpoint = checkpoints2026[schoolSlug as keyof typeof checkpoints2026];
    const closeout = closeout2026[schoolSlug as keyof typeof closeout2026];
    const target = report.checkpointDate ? checkpoint : closeout;
    if (report.season !== season || !target || target[0] !== teamGames || target[1] !== through ||
        (report.checkpointDate !== undefined && report.checkpointDate !== checkpoint?.[2]) ||
        report.includesPostseason !== true || !report.source.trim() || !report.players.length || schools.has(schoolSlug)) {
      throw new Error(`Invalid, provisional or duplicate season report for ${schoolSlug}`);
    }
    schools.add(schoolSlug);
    for (const row of report.players) {
      const { playerId, player: name } = row;
      const existing = players.get(playerId);
      const profile = getPlayerProfile(playerId, season);
      if (pendingIdentities.has(playerId)) throw new Error(`Unresolved identity: ${playerId}`);
      if ((!existing && !profile && !row.newIdentitySource?.trim()) || seen.has(playerId) || !name.trim() || !categories.some(key => row[key]) ||
          (existing && (existing.schoolSlug !== schoolSlug || existing.player !== name)) ||
          (profile && (profile.schoolSlug !== schoolSlug || profile.name !== name)) ||
          (!existing && getPlayerId(schoolSlug, name, season) !== playerId)) {
        throw new Error(`Duplicate or mismatched season identity: ${playerId}`);
      }
      seen.add(playerId);
      const player = existing ?? create(name, schoolSlug, playerId);
      // Weekly arithmetic starts at zero. Never present an empty accumulator as a confirmed TD/INT.
      if (!row.passing && !player.passing.attempts) {
        player.passing.touchdowns = undefined;
        player.passing.interceptions = undefined;
      }
      if (!row.rushing && !player.rushing.attempts) player.rushing.touchdowns = undefined;
      if (!row.receiving && !player.receiving.receptions) player.receiving.touchdowns = undefined;
      for (const key of categories) {
        const line = row[key];
        if (!line) continue;
        validateLine(row, key, teamGames, player, reports);
        // Rebuild the category explicitly, so a blank TD or INT cannot inherit a weekly value.
        if (key === "passing" && row.passing) {
          const { completions, attempts, yards, touchdowns, interceptions } = row.passing;
          player.passing = { completions, attempts, yards, touchdowns, interceptions, completionPercentage: 0 };
        } else if (key === "rushing" && row.rushing) {
          const { attempts, yards, touchdowns } = row.rushing;
          player.rushing = { attempts, yards, touchdowns, yardsPerCarry: 0 };
        } else if (key === "receiving" && row.receiving) {
          const { receptions, yards, touchdowns } = row.receiving;
          player.receiving = { receptions, yards, touchdowns, yardsPerReception: 0 };
        }
        const complete = line.gamesPlayed !== undefined && line.touchdowns !== undefined &&
          (key !== "passing" || row.passing?.interceptions !== undefined);
        const logs = player.completeness[key];
        player.completeness[key] = {
          ...logs, status: complete ? "complete" : "partial",
          seasonReport: { through, teamGames, gamesPlayed: line.gamesPlayed, logStatus: logs.status, ...(report.checkpointDate ? { checkpointDate: report.checkpointDate } : {}) },
        };
      }
    }
  }
}

// Lists arrive in descending order. Equal displayed values share a place (1, 2, 2, 4).
export function competitionRank<T>(
  entries: readonly T[], index: number, metric: (entry: T) => number | undefined,
) {
  if (index < 0 || index >= entries.length) return undefined;
  const value = metric(entries[index]);
  if (value === undefined) return undefined;
  while (index > 0 && metric(entries[index - 1]) === value) index--;
  return index + 1;
}
