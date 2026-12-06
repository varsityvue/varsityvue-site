import { completePostseasonStanding } from "./playoff-record-presentation";
import assert from "node:assert/strict";
import test from "node:test";
import { gameCenterTeamCaption } from "./game-site-presentation";
import { getGames } from "./games";
import { getStandingForSchoolFromGames } from "./standings";
import { formatOverallRecord } from "./school-record-presentation";

test("Game Center captions distinguish confirmed sides and known, unknown and zero records", () => {
  const game = getGames().find(g => g.playoff?.round === "State Semifinal" && g.homeSchoolSlug === "brock")!;
  const record = { overallRecordKnown: true, overallWins: 13, overallLosses: 1 };
  assert.equal(gameCenterTeamCaption(game, true, record), "Home · 13-1");
  assert.equal(gameCenterTeamCaption(game, false, undefined), "Away");
  assert.equal(gameCenterTeamCaption({ ...game, designatedSidesConfirmed: false }, false, record), "13-1");
  assert.equal(gameCenterTeamCaption({ ...game, designatedSidesConfirmed: false }, true, { ...record, overallRecordKnown: false }), undefined);
  const nocona = getStandingForSchoolFromGames("nocona", getGames());
  assert.equal(formatOverallRecord(completePostseasonStanding(nocona, getGames(), "nocona")), "—");
  assert.equal(formatOverallRecord({overallRecordKnown:true, overallWins:0, overallLosses:0}), "0-0");
});
