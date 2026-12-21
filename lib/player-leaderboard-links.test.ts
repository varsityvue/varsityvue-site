import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import SchoolTeamLeaders from "@/components/SchoolTeamLeaders";
import { getPlayerProfile } from "@/lib/player-profiles";
import { getPlayerSeasonStat, getPassingLeaders, getRushingLeaders, getReceivingLeaders } from "@/lib/player-stats";
import { getSchoolBySlug } from "@/lib/schools";

test("canonical 2026 statistics leaderboard entries resolve even when no static roster profile exists", () => {
  const schoolSlug = "stephenville";
  const districtId = getSchoolBySlug(schoolSlug)!.districtId;
  const scopes = [{ schoolSlug }, { districtId }, {}];
  for (const scope of scopes) {
    const groups = [
      getPassingLeaders({ ...scope, minAttempts: 1 }),
      getRushingLeaders({ ...scope, minAttempts: 1 }),
      getReceivingLeaders({ ...scope, minReceptions: 1 }),
    ];
    for (const rows of groups) for (const row of rows) assert.equal(getPlayerSeasonStat(row.playerId, 2026)?.playerId, row.playerId);
  }
  const id = "stephenville-trot-jordan-2026";
  assert.equal(getPlayerProfile(id, 2026), undefined);
  assert.equal(getPlayerSeasonStat(id, 2026)?.player, "Trot Jordan");
});

test("Stephenville school leaders link directly to statistical player pages without adding roster entries", async () => {
  const html = renderToStaticMarkup(await SchoolTeamLeaders({ schoolSlug: "stephenville" }));
  for (const slug of ["trot-jordan", "zyler-mcclendon", "caden-monk", "adan-jergins"]) {
    assert.ok(html.includes(`href="/players/stephenville-${slug}-2026"`), slug);
  }
  assert.ok(html.includes("7/16 finals with logs"));
  assert.ok(html.includes("Season · 16 GP"));
});
