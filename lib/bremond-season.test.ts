import assert from "node:assert/strict";
import test from "node:test";
import { december2026BackfillIds } from "@/data/historical-game-ids";
import { getGames, getGamesForSchool } from "./games";
import { completePostseasonStanding } from "./playoff-record-presentation";
import { getSchoolScoringAverages } from "./school-scoring-averages";
import { getStandingForSchoolFromGames } from "./standings";

const beforeFinal = new Date("2026-12-15T12:00:00-06:00");
const bremond = getGamesForSchool("bremond", beforeFinal);

test("Bremond has ten regular season wins, an open Week 4 and a single scheduled championship", () => {
  assert.equal(bremond.length, 16);
  assert.deepEqual(bremond.slice(0, 10).map(g => {
    const home = g.homeSchoolSlug === "bremond";
    assert.equal(g.status, "final");
    assert.equal(g.districtGame, g.week! >= 5);
    assert.equal(g.gameType, g.districtGame ? "district" : "regular");
    assert.equal(g.kickoff?.slice(10), g.week! < 4 ? "T19:30:00-05:00" : g.week === 11 ? "T19:00:00-06:00" : "T19:00:00-05:00");
    return [g.week, g.kickoff?.slice(5, 10), home ? "vs" : "at", home ? g.awayTeam : g.homeTeam,
      home ? g.homeScore : g.awayScore, home ? g.awayScore : g.homeScore];
  }), [
    [1, "08-28", "vs", "Hamilton", 26, 21],
    [2, "09-04", "at", "Marlin", 51, 14],
    [3, "09-11", "vs", "Hearne", 42, 18],
    [5, "09-25", "at", "Somerville", 63, 20],
    [6, "10-02", "vs", "Milano", 59, 0],
    [7, "10-09", "at", "Bartlett", 55, 6],
    [8, "10-16", "vs", "Snook", 63, 0],
    [9, "10-23", "at", "Burton", 36, 13],
    [10, "10-30", "at", "Holland", 61, 16],
    [11, "11-06", "vs", "Chilton", 47, 36],
  ]);
  const final = bremond[15];
  assert.equal(final.id, "2026-state-championship-2a-d2");
  assert.equal(final.awaySchoolSlug, "windthorst");
  assert.equal(final.kickoff, "2026-12-16T19:00:00-06:00");
  assert.equal(final.status, "upcoming");
  assert.equal(final.homeScore, undefined);
  assert.equal(final.awayScore, undefined);
});

test("all 15 results count once on the hub with the verified playoff feed", () => {
  // Home and away order in VarsityVue's four feed-backed rounds.
  const feed = new Map([
    ["2026-area-2a-d2-iv-1", [71, 21]],
    ["2026-regional-semifinal-2a-d2-iv-1", [32, 44]],
    ["2026-regional-final-2a-d2-iv-1", [0, 40]],
    ["2026-state-semifinal-2a-d2-2", [35, 10]],
  ]);
  const games = bremond.map(game => {
    const result = feed.get(game.id);
    return result ? { ...game, status: "final" as const, publicScoreVerified: true,
      homeScore: result[0], awayScore: result[1] } : game;
  });
  const standing = getStandingForSchoolFromGames("bremond", games)!;
  assert.deepEqual([standing.overallWins, standing.overallLosses, standing.districtWins, standing.districtLosses], [15, 0, 7, 0]);
  assert.equal(completePostseasonStanding(standing, games, "bremond")?.overallWins, 15);
  const summary = getSchoolScoringAverages("bremond", games);
  assert.deepEqual([summary.scoredGames, summary.pointsFor, summary.pointsAllowed], [15, 754, 221]);
});

test("December additions stay separate from the historical pilot and scoring catalogs", () => {
  const additions = getGames(beforeFinal).filter(game => december2026BackfillIds.has(game.id));
  assert.equal(additions.length, 18);
  assert.deepEqual(additions.filter(g => [g.homeSchoolSlug, g.awaySchoolSlug].includes("bremond")).map(g => g.id).sort(),
    bremond.slice(1, 10).map(g => g.id).sort());
  const muenster = additions.filter(g => g.homeSchoolSlug === "muenster" || g.awaySchoolSlug === "muenster");
  assert.deepEqual(muenster.map(g => [g.week, g.awaySchoolSlug, g.homeSchoolSlug, g.awayScore, g.homeScore]), [
    [1, "muenster", "lindsay", 55, 0], [3, "muenster", "windthorst", 33, 28],
    [4, "collinsville", "muenster", 50, 47], [5, "fort-worth-christian", "muenster", 21, 38],
    [7, "muenster", "tioga", 53, 48], [8, "muenster", "alvord", 56, 7],
    [9, "nocona", "muenster", 31, 56], [10, "muenster", "chico", 66, 14],
    [11, "olney", "muenster", 0, 76],
  ]);
});
