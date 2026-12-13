import recordData from "@/data/playoff-records-through-area-2026.json";
import type { Standing } from "@/lib/standings";
import type { Game } from "@/types/platform";
import { verifiedWinner } from "@/lib/playoff-bracket-advancement";

// UIL football/state lists these records entering the 2026 finals.
const enteringFinal: Partial<Record<string, { wins: number; losses: number }>> = {
  "mansfield-timberview": { wins: 15, losses: 0 },
  "fort-bend-crawford": { wins: 14, losses: 1 },
  "north-crowley": { wins: 15, losses: 0 },
  "sheldon-king": { wins: 14, losses: 1 },
  "frisco-lone-star": { wins: 15, losses: 0 },
  "smithson-valley": { wins: 14, losses: 0 },
  "allen": { wins: 15, losses: 0 },
  "katy": { wins: 15, losses: 0 },
  "matador-motley-county": { wins: 13, losses: 1 },
  "strawn": { wins: 12, losses: 2 },
  "jayton": { wins: 13, losses: 1 },
  "gordon": { wins: 13, losses: 0 },
};

const throughArea = new Map(recordData.records.map(row => [row.schoolSlug, row]));
const postAreaRounds = new Set(["Regional Semifinal", "Regional Final", "State Semifinal", "State Championship"]);

/** Source-backed full-season records fill schedule gaps; only verified later results extend them. */
export function completePostseasonStanding(standing: Standing | undefined, games: Game[], schoolSlug: string, season = 2026) {
  if (!standing) return undefined;
  const postseason = games.filter(g => g.season === season && (!g.sport || g.sport === "football") && g.gameType === "playoff" && (g.homeSchoolSlug === schoolSlug || g.awaySchoolSlug === schoolSlug));
  const finalist = season === 2026 ? enteringFinal[schoolSlug] : undefined;
  const baseline = finalist ?? (season === recordData.season ? throughArea.get(schoolSlug) : undefined);
  if (baseline) {
    let wins = baseline.wins;
    let losses = baseline.losses;
    const outcomes = new Map<string, Set<boolean>>();
    for (const game of postseason) {
      if (finalist && game.playoff?.round !== "State Championship") continue;
      if (!game.playoff || !postAreaRounds.has(game.playoff.round) || !verifiedWinner(game) || !game.homeSchoolSlug || !game.awaySchoolSlug) continue;
      const home = game.homeScore ?? game.score?.home;
      const away = game.awayScore ?? game.score?.away;
      const winningSlug = game.resultType === "forfeit" ? game.officialWinnerSchoolSlug
        : typeof home === "number" && typeof away === "number" ? (home > away ? game.homeSchoolSlug : game.awaySchoolSlug)
        : null;
      if (!winningSlug) continue;
      const won = winningSlug === schoolSlug;
      const results = outcomes.get(game.id) ?? new Set<boolean>();
      results.add(won);
      outcomes.set(game.id, results);
    }
    for (const results of outcomes.values()) {
      if (results.size !== 1) continue; // Conflicting copies are not a verified outcome.
      if (results.has(true)) wins++;
      else losses++;
    }
    return { ...standing, overallWins: wins, overallLosses: losses, overallRecordKnown: true, hasVerifiedSeasonBaseline: true };
  }
  if (!postseason.length) return standing;
  const verifiedFinals = postseason.filter(g => verifiedWinner(g)).length;
  return standing.overallWins + standing.overallLosses >= 10 + verifiedFinals ? standing : { ...standing, overallRecordKnown: false };
}
