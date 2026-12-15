import test from "node:test";
import assert from "node:assert/strict";
import { goldthwaiteCloseout } from "@/data/goldthwaite-closeout";
import { gameStats } from "@/lib/all-game-stats";
import { getGames } from "@/lib/games";
import { getPlayerGameLog } from "@/lib/player-game-log";
import { getPlayerSeasonStat } from "@/lib/player-stats";

const slug = "goldthwaite";
const categories = ["passing", "rushing", "receiving"] as const;
const games = gameStats.filter(g => g.season === 2026 && g.passing.some(p => p.schoolSlug === slug));
const ids = new Set(goldthwaiteCloseout.map(g => g.gameId));
const history = games.filter(g => !ids.has(g.gameId));
const rushing = (group: typeof games, player: string) => group.flatMap(g => g.rushing)
  .filter(r => r.schoolSlug === slug && r.player === player).reduce((s, r) => s + r.yards, 0);

test("Goldthwaite adds five distinct game IDs, 49 player lines, no opponent lines or inferred scores", () => {
  assert.equal(history.length, 8);
  assert.equal(ids.size, 5);
  assert.equal(games.length, 13);
  assert.equal(new Set(games.map(g => g.gameId)).size, 13);
  let lines = 0;
  for (const g of goldthwaiteCloseout) {
    assert.equal(gameStats.filter(x => x.gameId === g.gameId).length, 1);
    assert.deepEqual([g.teamStats, g.quarterScores, g.scoringPlays], [[], [], []]);
    for (const c of categories) {
      assert.ok(g[c].every(p => p.schoolSlug === slug));
      assert.equal(new Set(g[c].map(p => p.player)).size, g[c].length);
      lines += g[c].length;
    }
  }
  assert.equal(lines, 49);
  for (const g of games) {
    const q = g.passing.filter(p => p.schoolSlug === slug);
    const r = g.receiving.filter(p => p.schoolSlug === slug);
    assert.equal(q.reduce((s,p) => s+p.completions,0), r.reduce((s,p) => s+p.receptions,0));
    for (const k of ["yards", "touchdowns"] as const) {
      assert.equal(q.reduce((s,p) => s+p[k]!,0), r.reduce((s,p) => s+p[k]!,0));
    }
  }
});

test("Goldthwaite keeps the original eight-game subtotals and records negative and zero yards", async () => {
  assert.equal(rushing(history, "Landry Sanderson"), 1155);
  assert.equal(history.flatMap(g => g.passing).filter(r => r.schoolSlug === slug && r.player === "Hayes Greenway").reduce((s,r) => s+r.yards,0),1250);
  assert.equal(rushing(games, "Landry Sanderson"), 1917);
  const player = (name: string) => getPlayerSeasonStat("goldthwaite-"+name+"-2026", 2026, [])!;
  assert.equal(player("aidyn-lee").receiving.yards, 765);
  assert.equal(player("hayes-greenway").passing.yards, 1925);
  assert.equal(player("landry-sanderson").gamesRecorded, 13);
  assert.equal(player("landry-sanderson").rushing.touchdowns, 31);
  assert.equal(player("bentley-perry").passing.completions, 1);
  assert.equal(player("bentley-perry").passing.yards, 0);
  const logs = (name: string) => getPlayerGameLog(player(name).playerId,2026,getGames(),[]);
  assert.equal((await logs("scott-reynolds")).find(g => g.gameId.includes("cross-plains"))?.receiving?.yards,-7);
  assert.equal((await logs("hayes-greenway")).find(g => g.gameId.includes("regional-semifinal"))?.rushing?.yards,-1);
});
