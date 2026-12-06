import { getGamePresentation, type GamePresentationKind } from "./game-presentation";
import { gameOpponentPrefix } from "./game-site-presentation";
import { formatPlayoffKickoff } from "./playoffs";
import type { Game, School } from "@/types/platform";

/** A catalog entry alone does not establish tracked public coverage. */
export function getTrackedDirectorySchools(schools: readonly School[], games: readonly Game[]): School[] {
  const trackedSlugs = new Set(games.flatMap((game) => [game.homeSchoolSlug, game.awaySchoolSlug]));
  return schools.filter((school) => school.status === "pilot" || trackedSlugs.has(school.slug));
}

export type DirectoryGame = {
  id: string;
  label: string;
  matchup: string;
  detail: string;
  live: boolean;
};

const gamePriority: Record<GamePresentationKind, number> = {
  verified_live: 0,
  kickoff_window: 1,
  scheduled: 2,
  awaiting_score_update: 3,
  postponed: 3,
  cancelled: 3,
  awaiting_verification: 3,
  verified_final: 3,
  verified_exceptional: 3,
};

/** Select one matchup per school using one public scoreboard snapshot for the whole directory. */
export function getDirectoryGames(games: readonly Game[], now = new Date()) {
  const candidates = games
    .filter(
      (game) =>
        game.gameType !== "bye" &&
        game.gameType !== "scrimmage" &&
        game.awayTeam &&
        game.homeTeam &&
        game.awaySchoolSlug !== "special-event" &&
        game.homeSchoolSlug !== "special-event",
    )
    .map((game) => {
      const kickoff = game.kickoff ?? game.date;
      const presentation = getGamePresentation({ ...game, kickoff }, now);
      const time = Date.parse(kickoff ?? "");
      const rank = gamePriority[presentation.kind];
      // Earliest upcoming kickoff, then most recent result. Undated games sort last within each group.
      const order = Number.isFinite(time)
        ? rank === gamePriority.verified_final
          ? -time
          : time
        : Infinity;
      return { game, presentation, kickoff, rank, order };
    })
    .sort((a, b) => a.rank - b.rank || a.order - b.order || a.game.id.localeCompare(b.game.id));

  const bySchool = new Map<string, DirectoryGame>();
  for (const { game, presentation, kickoff } of candidates) {
    for (const isHome of [false, true]) {
      const slug = isHome ? game.homeSchoolSlug : game.awaySchoolSlug;
      if (!slug || bySchool.has(slug)) continue;
      const opponent = isHome ? game.awayTeam : game.homeTeam;
      const home = game.homeScore ?? game.score?.home;
      const away = game.awayScore ?? game.score?.away;
      let detail = presentation.label;
      if (presentation.kind === "scheduled") detail = formatPlayoffKickoff(kickoff);
      if (presentation.kind === "verified_exceptional")
        detail = game.resultType === "forfeit" ? "Final · Forfeit" : "Final · No contest";
      if (presentation.showScore && home !== undefined && away !== undefined) {
        const [team, other] = isHome ? [home, away] : [away, home];
        const result = team === other ? "T" : team > other ? "W" : "L";
        detail = presentation.freshness && presentation.freshness !== "fresh" ? `${presentation.label} · ${team}–${other}` : presentation.authoritativeLive
          ? `Live · ${team}–${other}`
          : `Final · ${result} ${team}–${other}`;
      }
      bySchool.set(slug, {
        id: game.id,
        label: game.playoff?.round ?? (presentation.kind === "scheduled" ? "Next game" : "Game Center"),
        matchup: `${gameOpponentPrefix(game, isHome)} ${opponent}`,
        detail,
        live: presentation.authoritativeLive,
      });
    }
  }
  return bySchool;
}
