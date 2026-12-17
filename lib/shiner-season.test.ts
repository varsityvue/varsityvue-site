import assert from "node:assert/strict";
import test from "node:test";
import { december2026BackfillIds } from "@/data/historical-game-ids";
import { getGames, getGamesForSchool } from "./games";
import { getSchoolScoringAverages } from "./school-scoring-averages";
import { getStandingForSchoolFromGames } from "./standings";
import { beforeShinerFreerKickoff } from "./historical-playoff-fixture";

const beforeFinal = new Date("2026-12-16T12:00:00-06:00");
const games = getGamesForSchool("shiner", beforeFinal);

test("Shiner has the ten verified regular-season results and six existing playoff games", () => {
  assert.equal(games.length, 16);
  assert.equal(new Set(games.map(g => g.id)).size, 16);
  assert.deepEqual(games.slice(0, 10).map(g => {
    const home = g.homeSchoolSlug === "shiner";
    assert.equal(g.status, "final");
    assert.equal(g.districtGame, g.week! >= 5);
    assert.equal(g.gameType, g.districtGame ? "district" : "regular");
    assert.ok(december2026BackfillIds.has(g.id));
    return [g.week, g.kickoff, home ? "vs" : "at", home ? g.awayTeam : g.homeTeam,
      home ? g.homeScore : g.awayScore, home ? g.awayScore : g.homeScore];
  }), [
    [1, "2026-08-28T19:30:00-05:00", "vs", "Vanderbilt Industrial", 41, 12],
    [2, "2026-09-04T19:30:00-05:00", "at", "Orange Grove", 32, 7],
    [3, "2026-09-11T19:30:00-05:00", "at", "Poth", 14, 7],
    [4, "2026-09-18T19:30:00-05:00", "vs", "Boling", 28, 14],
    [5, "2026-09-25T19:00:00-05:00", "vs", "Danbury", 60, 0],
    [6, "2026-10-02T19:00:00-05:00", "at", "Weimar", 62, 0],
    [7, "2026-10-09T19:00:00-05:00", "vs", "Bloomington", 43, 3],
    [8, "2026-10-16T19:30:00-05:00", "at", "Ganado", 41, 23],
    [9, "2026-10-23T19:30:00-05:00", "vs", "Flatonia", 54, 0],
    [10, "2026-10-30T19:30:00-05:00", "at", "Kenedy", 56, 19],
  ]);
  assert.deepEqual(games.slice(10).map(g => [g.id, g.kickoff]), [
    ["2026-bi-district-2a-d1-iv-5", "2026-11-12T19:00:00-06:00"],
    ["2026-area-2a-d1-iv-3", "2026-11-19T19:00:00-06:00"],
    ["2026-regional-semifinal-2a-d1-iv-2", "2026-11-27T15:00:00-06:00"],
    ["2026-regional-final-2a-d1-iv-1", "2026-12-03T19:00:00-06:00"],
    ["2026-state-semifinal-2a-d1-2", "2026-12-10T19:00:00-06:00"],
    ["2026-state-championship-2a-d1", "2026-12-17T15:00:00-06:00"],
  ]);
  assert.equal(games[15].status, "upcoming");
  assert.equal(games[15].awaySchoolSlug, "muenster");
  assert.equal(games[15].homeScore, undefined);
  assert.equal(games[15].awayScore, undefined);
  const freer = games[10];
  assert.deepEqual([freer.homeSchoolSlug, freer.awaySchoolSlug, freer.homeScore, freer.awayScore, freer.publicScoreVerified], ["shiner", "freer", 70, 7, true]);
  assert.equal(freer.isNeutralSite, null);
  assert.equal(freer.designatedSidesConfirmed, false);
  assert.equal(beforeShinerFreerKickoff(freer).kickoff, undefined);
  assert.equal(getGames(beforeFinal).length, new Set(getGames(beforeFinal).map(g => g.id)).size);
});

test("Shiner's fifteen pre-championship wins count exactly once with the existing verified playoff feed", () => {
  const feed = new Map<string, [number, number]>([
    ["2026-area-2a-d1-iv-3", [41, 12]],
    ["2026-regional-semifinal-2a-d1-iv-2", [14, 48]],
    ["2026-regional-final-2a-d1-iv-1", [28, 21]],
    ["2026-state-semifinal-2a-d1-2", [35, 13]],
  ]);
  const withScores = games.map(g => {
    const pair = feed.get(g.id);
    return pair ? { ...g, status: "final" as const, publicScoreVerified: true, homeScore: pair[0], awayScore: pair[1] } : g;
  });
  const standing = getStandingForSchoolFromGames("shiner", withScores)!;
  assert.deepEqual([standing.overallWins, standing.overallLosses, standing.districtWins, standing.districtLosses], [15, 0, 6, 0]);
  const averages = getSchoolScoringAverages("shiner", withScores);
  assert.deepEqual([averages.scoredGames, averages.pointsFor, averages.pointsAllowed], [15, 653, 152]);
});
