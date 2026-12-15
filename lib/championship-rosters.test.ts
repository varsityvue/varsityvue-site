import assert from "node:assert/strict";
import test from "node:test";
import { getFeaturedAthlete } from "@/data/featured-athletes";
import { getPlayerId, getPlayerSeasonStat } from "@/lib/player-stats";
import { getSchoolRoster } from "@/lib/rosters";

for (const slug of ["bremond", "windthorst"]) {
  test(`${slug} 2026 roster links 35 unique jersey numbers to the right profiles`, () => {
    const roster = getSchoolRoster(slug, 2026);
    assert.equal(roster.length, 35);
    assert.equal(new Set(roster.map(p => p.jerseyNumber)).size, 35);
    assert.equal(new Set(roster.map(p => p.playerId)).size, 35);
    let last = -1;
    for (const player of roster) {
      const number = Number(player.jerseyNumber);
      assert.ok(Number.isInteger(number) && number > last && number <= 99);
      last = number;
      assert.ok(player.grade && player.positions?.length);
      assert.equal(player.playerId, getPlayerId(slug, player.name, 2026));
      const page = getPlayerSeasonStat(player.playerId, 2026);
      assert.equal(page?.player, player.name);
      assert.equal(page?.schoolSlug, slug);
      if (slug === "bremond") {
        assert.ok(player.height && player.weight);
      } else {
        assert.equal(player.height, undefined);
        assert.equal(player.weight, undefined);
      }
    }
  });
}

test("Bremond retains #0, distinct Scott profiles and the published athlete details", () => {
  const players = getSchoolRoster("bremond", 2026);
  assert.equal(players[0].jerseyNumber, "0");
  assert.equal(players[0].name, "Zabrayden Nobles");
  assert.deepEqual(players.filter(p => p.name.endsWith(" Scott")).map(p => p.name),
    ["Tyriq Scott", "Jaden Scott", "Jeremiah Scott"]);
  const feature = getFeaturedAthlete("bremond", 2026)!;
  const jaden = players.find(p => p.jerseyNumber === String(feature.number))!;
  assert.equal(jaden.name, feature.name);
  assert.equal(jaden.grade, "Junior");
  assert.equal(jaden.positions?.join(" / "), feature.positions);
  assert.equal(`${jaden.height} · ${jaden.weight} lb`, feature.measurements);
});

test("Windthorst keeps the full name at #11 and all three roles at #6", () => {
  const players = getSchoolRoster("windthorst", 2026);
  assert.equal(players.find(p => p.jerseyNumber === "11")?.name, "Billy Ray Thompson");
  assert.deepEqual(players.find(p => p.jerseyNumber === "6")?.positions, ["WR", "K", "CB"]);
});
