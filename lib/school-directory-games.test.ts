import assert from "node:assert/strict";
import test from "node:test";
import type { Game } from "../types/platform";
import { getDirectoryGames } from "./school-directory";

const now = new Date("2026-11-30T18:00:00Z");
const next: Game = {
  id: "next",
  season: 2026,
  gameType: "playoff",
  districtGame: false,
  status: "upcoming",
  playoff: { round: "Regional Final", division: "4A Division I" },
  isNeutralSite: true,
  homeSchoolSlug: "home",
  awaySchoolSlug: "away",
  homeTeam: "Home",
  awayTeam: "Away",
  kickoff: "2026-12-04T19:00:00-06:00",
};
const prior: Game = {
  ...next,
  id: "prior",
  status: "final",
  kickoff: "2026-11-27",
  scoreVerifiedAt: now.toISOString(), publicScoreVerified: true,
  homeScore: 21,
  awayScore: 0,
};

test("both schools link to the next Game Center ahead of past results and later kickoffs", () => {
  const games = getDirectoryGames([prior, { ...next, id: "later", kickoff: "2026-12-11" }, next], now);
  assert.deepEqual(games.get("away"), {
    id: "next",
    label: "Regional Final",
    matchup: "vs. Home",
    detail: "Fri, Dec 4 · 7:00 PM CST",
    live: false,
  });
  assert.equal(games.get("home")?.matchup, "vs. Away");
  assert.equal(getDirectoryGames([{ ...next, isNeutralSite: false }], now).get("away")?.matchup, "at Home");
  assert.equal(
    getDirectoryGames([{ ...next, isNeutralSite: false, designatedSidesConfirmed: false }], now).get("away")
      ?.matchup,
    "vs. Home",
  );
});

test("verified live and kickoff-window games take priority, but only verified live shows a score", () => {
  const game: Game = { ...prior, status: "live", kickoff: "2026-11-30T17:00:00Z" };
  assert.equal(getDirectoryGames([next, game], now).get("away")?.detail, "Live · 0–21");
  const unverified = getDirectoryGames([next, { ...game, publicScoreVerified: false }], now).get("home");
  assert.match(unverified!.detail, /live score unavailable/);
  assert.equal(unverified?.live, false);
});

test("dates without times, latest results, and exceptional outcomes are school-relative", () => {
  assert.match(
    getDirectoryGames([{ ...next, kickoff: undefined, date: "2026-12-04" }], now).get("home")!.detail,
    /Time TBD/,
  );
  const games = getDirectoryGames([prior, { ...prior, id: "older", kickoff: "2026-11-19" }], now);
  assert.equal(games.get("home")?.detail, "Final · W 21–0");
  assert.equal(games.get("away")?.detail, "Final · L 0–21");
  assert.equal(
    getDirectoryGames([{ ...prior, resultType: "forfeit" }], now).get("home")?.detail,
    "Final · Forfeit",
  );
  assert.match(
    getDirectoryGames([{ ...prior, publicScoreVerified: false }], now).get("home")!.detail,
    /awaiting verification/,
  );
  assert.equal(
    getDirectoryGames(
      [
        { ...next, gameType: "bye" },
        { ...next, gameType: "scrimmage" },
      ],
      now,
    ).size,
    0,
  );
});
