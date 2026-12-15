import { goldthwaiteCloseout } from "@/data/goldthwaite-closeout";
import { gameStats as baseGameStats } from "@/data/game-stats";
import { week2GameStats } from "@/data/week2-game-stats";
import { coachGameStats } from "@/data/coach-game-stats";
import { stamfordGameStats } from "@/data/stamford-game-stats";
import { ciscoGameStats } from "@/data/cisco-game-stats";
import { comancheGameStats } from "@/data/comanche-game-stats";
import { albanyGameStats } from "@/data/albany-game-stats";
import { stephenvilleGameStats } from "@/data/stephenville-game-stats";
import { santoGameStats } from "@/data/santo-game-stats";
import { deLeonWeek3GameStats } from "@/data/de-leon-week3-game-stats";
import { goldthwaiteSanSabaGameStats } from "@/data/goldthwaite-san-saba-game-stats";
import { ownerWeek4OffensiveStats } from "@/data/owner-week4-offensive-stats";
import { ownerWeek5OffensiveStats } from "@/data/owner-week5-offensive-stats";
import { ownerWeek8GameStats } from "@/data/owner-week8-game-stats";
import { ownerWeek7GameStats } from "@/data/owner-week7-game-stats";
import { applyDeLeonStatCorrections } from "@/data/de-leon-stat-corrections";
import { applyStatCompleteness } from "@/data/stat-completeness";

import { goldthwaiteCoachWeek5Week6Stats } from "@/data/goldthwaite-coach-week5-week6-stats";

const combinedGameStats = [
  ...baseGameStats,
  ...week2GameStats,
  ...coachGameStats,
  ...stamfordGameStats,
  ...ciscoGameStats,
  ...comancheGameStats,
  ...albanyGameStats,
  ...stephenvilleGameStats,
  ...santoGameStats,
  ...deLeonWeek3GameStats,
  ...goldthwaiteSanSabaGameStats,
  ...ownerWeek4OffensiveStats,
  ...ownerWeek5OffensiveStats,
  ...goldthwaiteCoachWeek5Week6Stats,
  ...ownerWeek7GameStats,
  ...ownerWeek8GameStats,
  ...goldthwaiteCloseout,
];

function getGameIdentity(game: (typeof combinedGameStats)[number]) {
  const weekMatch = game.gameId.match(/-week-(\d+)(?:$|-)/);
  const week = weekMatch?.[1];
  const participants = Array.from(
    new Set(game.quarterScores.map((line) => line.schoolSlug))
  ).sort();

  // A few legacy stat records use opposite home/away wording in gameId for the
  // same matchup. Prefer season + week + participants so those records cannot
  // be counted twice. Fall back to gameId when a full matchup cannot be proved.
  if (week && participants.length === 2) {
    return `${game.season}|week-${week}|${participants.join("|")}`;
  }

  return `${game.season}|${game.gameId}`;
}

// Legacy data and newer audited files can contain the same game under different
// gameIds (for example, reversed home/away wording). Keep exactly one statistical
// record per actual matchup. Later sources are the audited sources and therefore
// intentionally override earlier legacy records.
const uniqueGameStats = Array.from(
  combinedGameStats.reduce((games, game) => {
    games.set(getGameIdentity(game), game);
    return games;
  }, new Map<string, (typeof combinedGameStats)[number]>()).values()
);

export const gameStats = uniqueGameStats.map((game) => {
  const correctedGame = applyStatCompleteness(applyDeLeonStatCorrections(game));

  if (correctedGame.gameId !== "hawley-at-albany-2026-week-1") return correctedGame;

  return {
    ...correctedGame,
    quarterScores: correctedGame.quarterScores.map((line) =>
      line.schoolSlug === "hawley"
        ? { ...line, quarters: [13, 6, 0, 8], total: 27 }
        : line
    ),
  };
});
