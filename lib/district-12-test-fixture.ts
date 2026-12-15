import assert from "node:assert/strict";
import type { Game } from "@/types/platform";

// Explicit additions after the frozen migration catalogs; checked before exclusion.
const october17Delta = [
  ["jarrell-at-lampasas-2026-week-8",8,"jarrell","lampasas"],
  ["burnet-at-marble-falls-2026-week-8",8,"burnet","marble-falls"],
  ["lampasas-at-burnet-2026-week-9",9,"lampasas","burnet"],
  ["marble-falls-at-china-spring-2026-week-9",9,"marble-falls","china-spring"],
  ["china-spring-at-jarrell-2026-week-10",10,"china-spring","jarrell"],
  ["marble-falls-at-lampasas-2026-week-10",10,"marble-falls","lampasas"],
  ["jarrell-at-burnet-2026-week-11",11,"jarrell","burnet"],
  ["lampasas-at-china-spring-2026-week-11",11,"lampasas","china-spring"],
] as const;
const october17Ids = new Set<string>(october17Delta.map(g => g[0]));

// Frozen expectations from the approved District 12 evidence package.
// Used only by tests; never imported by runtime code or installed into a database.
export const retrospectiveDistrict12Results: Game[] = [
  {
    "id": "burnet-at-blanco-2026-week-4",
    "season": 2026,
    "week": 4,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "blanco",
    "awaySchoolSlug": "burnet",
    "homeTeam": "Blanco",
    "awayTeam": "Burnet",
    "kickoff": "2026-09-18T19:00:00-05:00",
    "districtGame": false,
    "homeScore": 28,
    "awayScore": 7,
    "score": {
      "home": 28,
      "away": 7,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "gatesville-at-burnet-2026-week-5",
    "season": 2026,
    "week": 5,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "burnet",
    "awaySchoolSlug": "gatesville",
    "homeTeam": "Burnet",
    "awayTeam": "Gatesville",
    "kickoff": "2026-09-25T19:00:00-05:00",
    "districtGame": false,
    "homeScore": 7,
    "awayScore": 42,
    "score": {
      "home": 7,
      "away": 42,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "burnet-at-china-spring-2026-week-7",
    "season": 2026,
    "week": 7,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "china-spring",
    "awaySchoolSlug": "burnet",
    "homeTeam": "China Spring",
    "awayTeam": "Burnet",
    "kickoff": "2026-10-09T19:00:00-05:00",
    "districtGame": true,
    "homeScore": 31,
    "awayScore": 33,
    "score": {
      "home": 31,
      "away": 33,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "china-spring-at-glen-rose-2026-week-4",
    "season": 2026,
    "week": 4,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "glen-rose",
    "awaySchoolSlug": "china-spring",
    "homeTeam": "Glen Rose",
    "awayTeam": "China Spring",
    "kickoff": "2026-09-18T19:00:00-05:00",
    "districtGame": false,
    "homeScore": 42,
    "awayScore": 39,
    "score": {
      "home": 42,
      "away": 39,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "brownwood-at-china-spring-2026-week-5",
    "season": 2026,
    "week": 5,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "china-spring",
    "awaySchoolSlug": "brownwood",
    "homeTeam": "China Spring",
    "awayTeam": "Brownwood",
    "kickoff": "2026-09-25T19:00:00-05:00",
    "districtGame": false,
    "homeScore": 21,
    "awayScore": 42,
    "score": {
      "home": 21,
      "away": 42,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "austin-eastside-memorial-at-jarrell-2026-week-4",
    "season": 2026,
    "week": 4,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "jarrell",
    "awaySchoolSlug": "austin-eastside-memorial",
    "homeTeam": "Jarrell",
    "awayTeam": "Austin Eastside Memorial",
    "kickoff": "2026-09-18T19:00:00-05:00",
    "districtGame": false,
    "homeScore": 49,
    "awayScore": 6,
    "score": {
      "home": 49,
      "away": 6,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "jarrell-at-madisonville-2026-week-5",
    "season": 2026,
    "week": 5,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "madisonville",
    "awaySchoolSlug": "jarrell",
    "homeTeam": "Madisonville",
    "awayTeam": "Jarrell",
    "kickoff": "2026-09-25T19:00:00-05:00",
    "districtGame": false,
    "homeScore": 31,
    "awayScore": 34,
    "score": {
      "home": 31,
      "away": 34,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "marble-falls-at-jarrell-2026-week-7",
    "season": 2026,
    "week": 7,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "jarrell",
    "awaySchoolSlug": "marble-falls",
    "homeTeam": "Jarrell",
    "awayTeam": "Marble Falls",
    "kickoff": "2026-10-09T19:00:00-05:00",
    "districtGame": true,
    "homeScore": 49,
    "awayScore": 7,
    "score": {
      "home": 49,
      "away": 7,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "austin-lasa-at-marble-falls-2026-week-4",
    "season": 2026,
    "week": 4,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "marble-falls",
    "awaySchoolSlug": "austin-lasa",
    "homeTeam": "Marble Falls",
    "awayTeam": "Austin LASA",
    "kickoff": "2026-09-18T19:00:00-05:00",
    "districtGame": false,
    "homeScore": 55,
    "awayScore": 0,
    "score": {
      "home": 55,
      "away": 0,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "marble-falls-at-geronimo-navarro-2026-week-5",
    "season": 2026,
    "week": 5,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "geronimo-navarro",
    "awaySchoolSlug": "marble-falls",
    "homeTeam": "Geronimo Navarro",
    "awayTeam": "Marble Falls",
    "kickoff": "2026-09-25T19:00:00-05:00",
    "districtGame": false,
    "homeScore": 34,
    "awayScore": 17,
    "score": {
      "home": 34,
      "away": 17,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "wimberley-at-lampasas-2026-week-4",
    "season": 2026,
    "week": 4,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "lampasas",
    "awaySchoolSlug": "wimberley",
    "homeTeam": "Lampasas",
    "awayTeam": "Wimberley",
    "kickoff": "2026-09-18T19:00:00-05:00",
    "districtGame": false,
    "homeScore": 14,
    "awayScore": 35,
    "score": {
      "home": 14,
      "away": 35,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  },
  {
    "id": "lago-vista-at-lampasas-2026-week-5",
    "season": 2026,
    "week": 5,
    "gameType": "regular",
    "status": "final",
    "homeSchoolSlug": "lampasas",
    "awaySchoolSlug": "lago-vista",
    "homeTeam": "Lampasas",
    "awayTeam": "Lago Vista",
    "kickoff": "2026-09-25T19:00:00-05:00",
    "districtGame": false,
    "homeScore": 42,
    "awayScore": 43,
    "score": {
      "home": 42,
      "away": 43,
      "period": "Final"
    },
    "coverageStatus": "none",
    "sourceStatus": "verified",
    "sourceLabel": "District 12 reconciliation: MaxPreps / Pigskin Prep / AP results"
  }
];

export const retrospectiveDistrict12Ids = new Set(retrospectiveDistrict12Results.map(g => g.id));

// Immutable migration catalogs describe the application at their original dates.
// Assert every newly published historical final before comparing that legacy scope.
// Added after the September snapshots. Week 2 (Holliday) was already present.
// Pin these independently of the live schedule and omit only these exact IDs.
const retrospectiveMuenster = [
  [1, "muenster", "lindsay", "2026-08-28T19:00:00-05:00", 55, 0],
  [3, "muenster", "windthorst", "2026-09-11T19:00:00-05:00", 33, 28],
  [4, "collinsville", "muenster", "2026-09-18T19:00:00-05:00", 50, 47],
  [5, "fort-worth-christian", "muenster", "2026-09-25T19:00:00-05:00", 21, 38],
  [7, "muenster", "tioga", "2026-10-09T19:00:00-05:00", 53, 48],
  [8, "muenster", "alvord", "2026-10-16T19:00:00-05:00", 56, 7],
  [9, "nocona", "muenster", "2026-10-23T19:00:00-05:00", 31, 56],
  [10, "muenster", "chico", "2026-10-30T19:00:00-05:00", 66, 14],
  [11, "olney", "muenster", "2026-11-06T19:00:00-06:00", 0, 76],
] as const;

export function historicalCatalogBeforeDistrict12(games: Game[]): Game[] {
  const muensterIds = new Set<string>();
  for (const [week, away, home, kickoff, awayScore, homeScore] of retrospectiveMuenster) {
    const id = `${away}-at-${home}-2026-week-${week}`;
    const rows = games.filter(game => game.id === id);
    assert.equal(rows.length, 1, id);
    const game = rows[0];
    const district = week >= 7;
    assert.deepEqual(
      [game.season, game.week, game.awaySchoolSlug, game.homeSchoolSlug, game.kickoff,
        game.gameType, game.districtGame, game.status, game.sourceStatus, game.awayScore, game.homeScore],
      [2026, week, away, home, kickoff, district ? "district" : "regular", district,
        "final", "verified", awayScore, homeScore], id);
    assert.deepEqual(game.score, { away: awayScore, home: homeScore, period: "Final" }, id);
    muensterIds.add(id);
  }
  assert.equal(muensterIds.size, 9);
  for (const [id,week,away,home] of october17Delta) {
    const rows=games.filter(g=>g.id===id);assert.equal(rows.length,1,id);
    assert.deepEqual([rows[0].week,rows[0].awaySchoolSlug,rows[0].homeSchoolSlug,rows[0].districtGame],[week,away,home,true]);
    const dates: Record<number,string>={8:"2026-10-16",9:"2026-10-23",10:"2026-10-30",11:"2026-11-06"};
    assert.equal(rows[0].kickoff,dates[week]+"T19:00:00"+(week===11?"-06:00":"-05:00"));
  }
  for (const expected of retrospectiveDistrict12Results) {
    const rows = games.filter(g => g.id === expected.id);
    assert.equal(rows.length, 1, expected.id);
    const actual = rows[0];
    for (const key of ["season", "week", "gameType", "status", "kickoff", "districtGame", "homeSchoolSlug", "awaySchoolSlug", "homeScore", "awayScore", "sourceStatus"] as const) {
      assert.equal(actual[key], expected[key], `${expected.id}: ${key}`);
    }
    assert.deepEqual(actual.score, expected.score, `${expected.id}: nested score`);
  }
  const jarrell = games.find(g => g.id === "austin-at-jarrell-2026-week-3");
  assert.ok(jarrell);
  assert.equal(jarrell.homeSchoolSlug, "austin");
  assert.equal(jarrell.awaySchoolSlug, "jarrell");
  assert.equal(jarrell.homeScore, 13);
  assert.equal(jarrell.awayScore, 32);
  assert.deepEqual(jarrell.score, { home: 13, away: 32, period: "Final" });
  assert.equal(jarrell.kickoff, "2026-09-11T19:00:00-05:00");
  return games.filter(g => !muensterIds.has(g.id) && !retrospectiveDistrict12Ids.has(g.id) && !october17Ids.has(g.id)).map(g =>
    g.id === jarrell.id ? { ...g, homeSchoolSlug: "jarrell", awaySchoolSlug: "austin", homeTeam: "Jarrell", awayTeam: "Austin", homeScore: 32, awayScore: 13, score: { home: 32, away: 13, period: "Final" } } : g);
}
