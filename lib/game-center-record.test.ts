import { completePostseasonStanding } from "./playoff-record-presentation";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { getGames } from "./games";
import { getStandingForSchoolFromGames } from "./standings";
import { formatOverallRecord } from "./school-record-presentation";

test("Game Center uses known-record formatting for both teams on both layouts", () => {
  const page = readFileSync("app/games/[gameId]/page.tsx", "utf8");
  // Both viewports use the same two team blocks after the responsive scoreboard release.
  for (const [home, team] of [[false, "awayTeamName"], [true, "homeTeamName"]] as const) {
    assert.ok(page.includes(`<TeamBlock label={teamCaption(${home})} team={${team}}`));
  }
  assert.match(page, /const standing = isHome \? homeStanding : awayStanding/);
  assert.match(page, /standing\?\.overallRecordKnown \? formatOverallRecord\(standing\) : undefined/);
  assert.doesNotMatch(page, /Standing\.overallWins/);
  const nocona = getStandingForSchoolFromGames("nocona", getGames());
  assert.equal(formatOverallRecord(completePostseasonStanding(nocona, getGames(), "nocona")), "—");
  assert.equal(formatOverallRecord({overallRecordKnown:true, overallWins:0, overallLosses:0}), "0-0");
});
