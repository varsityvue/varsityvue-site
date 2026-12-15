import assert from "node:assert/strict";
import test from "node:test";
import { getGames, getGamesForSchool } from "@/lib/games";
import { formatPlayoffKickoff, getPlayoffSchedule } from "@/lib/playoffs";

const beforeKickoff = new Date("2026-11-09T00:00:00Z");
const games = getGames();
const playoffs = getPlayoffSchedule(games, beforeKickoff);
const stephenville = playoffs.find(({ game }) => game.homeSchoolSlug === "stephenville")!.game;

test("postseason catalog has unique games with nullable neutrality shared by the school schedule", () => {
  const rounds = playoffs.map(({ game }) => game.playoff?.round);
  assert.equal(rounds.filter(round => round === "Bi-District").length, 192);
  assert.equal(rounds.filter(round => round === "Area").length, 96);
  assert.equal(rounds.filter(round => round === "Regional Semifinal").length, 48);
  assert.equal(rounds.filter(round => round === "Regional Final").length, 24);
  assert.equal(rounds.filter(round => round === "State Semifinal").length, 12);
  assert.equal(new Set(playoffs.map(({ game }) => [game.homeSchoolSlug, game.awaySchoolSlug].sort().join("|"))).size, playoffs.length);
  assert.ok(playoffs.every(({ game }) => (game.isNeutralSite === true || game.isNeutralSite === null) && !game.districtGame && ["Bi-District", "Area", "Regional Semifinal", "Regional Final", "State Semifinal", "State Championship"].includes(game.playoff?.round ?? "")));
  const championships = playoffs.filter(({ game }) => game.playoff?.round === "State Championship");
  assert.equal(championships.length, 12);
  assert.equal(new Set(championships.map(({ game }) => game.playoff?.division)).size, 12);
  for (const { game } of championships) {
    assert.equal(game.week, 17, game.id);
    assert.equal(game.isNeutralSite, true, game.id);
    for (const slug of [game.awaySchoolSlug, game.homeSchoolSlug]) {
      assert.ok(slug, game.id);
      const matches = getGamesForSchool(slug, beforeKickoff).filter(row => row.id === game.id);
      assert.equal(matches.length, 1, game.id);
      assert.deepEqual([matches[0].awaySchoolSlug, matches[0].homeSchoolSlug, matches[0].kickoff],
        [game.awaySchoolSlug, game.homeSchoolSlug, game.kickoff], game.id);
    }
  }
  assert.equal(stephenville.venue, "Wildcat Stadium, Temple");
  assert.ok(getGamesForSchool("stephenville", beforeKickoff).some(({ id }) => id === stephenville.id));
  assert.equal(playoffs[0].game.kickoff?.slice(0, 10), "2026-11-12");
});

test("playoff presentation separates verified scores from scheduled and unresolved games", () => {
  const [pending] = getPlayoffSchedule([{ ...stephenville, status: "scheduled", publicScoreVerified: false, homeScore: undefined, awayScore: undefined }], new Date("2026-11-14T07:00:00Z"));
  assert.equal(pending.presentation.kind, "awaiting_verification");
  assert.equal(pending.presentation.showScore, false);
  const [final] = getPlayoffSchedule([{ ...stephenville, status: "final", publicScoreVerified: true, homeScore: 0, awayScore: 7 }]);
  assert.equal(final.presentation.kind, "verified_final");
  assert.equal(final.presentation.showScore, true);
  const [postponed] = getPlayoffSchedule([{ ...stephenville, status: "postponed" }]);
  assert.equal(postponed.presentation.kind, "postponed");
});

test("playoff kickoff displays Central time without inventing times for date-only entries", () => {
  assert.match(formatPlayoffKickoff("2026-11-14T01:00:00Z"), /Fri, Nov 13 · 7:00 PM CST/);
  assert.match(formatPlayoffKickoff("2026-11-13"), /Fri, Nov 13 · Time TBD/);
  assert.equal(formatPlayoffKickoff("2026-02-30"), "Kickoff TBD");
  assert.equal(formatPlayoffKickoff("unknown"), "Kickoff TBD");
});
