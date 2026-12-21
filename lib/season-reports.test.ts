import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import AreaLeaders from "@/components/AreaLeaders";
import SchoolTeamLeaders from "@/components/SchoolTeamLeaders";
import { generateMetadata as playerMetadata } from "@/app/players/[playerId]/page";
import { gameStats } from "@/lib/all-game-stats";
import { getGames } from "@/lib/games";
import { getPlayerGameLog } from "@/lib/player-game-log";
import { getPlayerProfile } from "@/lib/player-profiles";
import { getSchoolBySlug } from "@/lib/schools";
import { getPassingLeaders, getPlayerId, getPlayerSeasonStat, getPlayerSeasonStats, getReceivingLeaders, getRushingLeaders } from "@/lib/player-stats";
import { competitionRank, coverageText, hasPlayerStats, playerCheckpointLabel } from "@/lib/season-reports";
import { seasonReports, type SeasonPlayer, type SeasonReport } from "@/data/season-reports";

// Synthetic inputs only. Never registered in the production data module.
const id = (name: string) => getPlayerId("de-leon", name, 2026);
const runner: SeasonPlayer = {
  playerId: id("Lane Couch"), player: "Lane Couch",
  rushing: { gamesPlayed: 13, attempts: 200, yards: 2001, touchdowns: 31 },
  receiving: { gamesPlayed: 13, receptions: 10, yards: 81, touchdowns: 0 },
};
const qb: SeasonPlayer = {
  playerId: id("Hud Price"), player: "Hud Price",
  passing: { completions: 181, attempts: 270, yards: 3001, touchdowns: 33 },
};
const receiver: SeasonPlayer = {
  playerId: id("Bryce Burkeen"), player: "Bryce Burkeen",
  receiving: { gamesPlayed: 13, receptions: 81, yards: 1002 },
};
const base: SeasonReport = {
  schoolSlug: "de-leon", season: 2026, teamGames: 13, through: "Mason",
  includesPostseason: true, source: "Synthetic test", players: [runner, qb, receiver],
};
const get = (row: SeasonPlayer) => getPlayerSeasonStat(row.playerId, 2026, [base])!;

test("season report replaces each supplied line once, leaving the game catalog and profile logs intact", async () => {
  const snapshot = JSON.stringify(gameStats);
  const logs = await getPlayerGameLog(runner.playerId, 2026, getGames());
  const before = getPlayerSeasonStat(runner.playerId, 2026, [])!;
  const after = get(runner);
  assert.equal(before.rushing.yards, 1440);
  assert.equal(after.rushing.yards, 2001);
  assert.equal(after.gamesRecorded, 7);
  assert.equal(after.completeness.rushing.seasonReport?.gamesPlayed, 13);
  assert.equal(after.completeness.rushing.seasonReport?.logStatus, before.completeness.rushing.status);
  assert.equal(after.completeness.rushing.gamesWithValues, before.completeness.rushing.gamesWithValues);
  assert.equal(after.playerId, before.playerId);
  assert.equal(getPlayerProfile(after.playerId)?.name, after.player);
  assert.deepEqual(get(runner), after);
  assert.deepEqual(await getPlayerGameLog(after.playerId, 2026, getGames()), logs);
  assert.equal(logs.length, 7);
  assert.equal(JSON.stringify(gameStats), snapshot);
});

test("derive rates once from independent totals, without balancing conflicting categories", () => {
  assert.equal(get(qb).passing.completionPercentage, 67);
  assert.equal(get(runner).rushing.yardsPerCarry, 10);
  assert.equal(get(receiver).receiving.yardsPerReception, 12.4);
  assert.equal(get(qb).passing.completions, 181);
  assert.equal(get(receiver).receiving.receptions, 81);
  assert.equal(get(runner).receiving.receptions, 10);
  assert.equal(get(qb).rushing.yards, 245);
  assert.equal(get(qb).completeness.rushing.seasonReport, undefined);
});

test("missing TD, INT and GP stay unknown while a reported zero remains zero", () => {
  assert.equal(get(receiver).receiving.touchdowns, undefined);
  assert.equal(get(qb).passing.interceptions, undefined);
  assert.equal(get(runner).receiving.touchdowns, 0);
  assert.equal(get(qb).completeness.passing.status, "partial");
  assert.equal(coverageText(get(qb).completeness.passing, get(qb), "passing"), "Season · — GP");
  assert.equal(coverageText(get(runner).completeness.rushing, get(runner), "rushing"), "Season · 13 GP");
  assert.equal(coverageText(get(qb).completeness.rushing, get(qb), "rushing"), "6 logs");
});

test("team, district and area use one identity and re-sort all three categories", () => {
  for (const scope of [{ schoolSlug: "de-leon" }, { districtId: getSchoolBySlug("de-leon")!.districtId }, {}]) {
    const rush = getRushingLeaders({ ...scope, minAttempts: 1 }, [base]);
    const pass = getPassingLeaders({ ...scope, minAttempts: 1 }, [base]);
    const rec = getReceivingLeaders({ ...scope, minReceptions: 1 }, [base]);
    assert.deepEqual([rush[0].playerId, pass[0].playerId, rec[0].playerId], [runner.playerId, qb.playerId, receiver.playerId]);
    for (const board of [rush, pass, rec]) assert.equal(new Set(board.map(p => p.playerId)).size, board.length);
    assert.deepEqual([rush[0].rushing.yards, pass[0].passing.yards, rec[0].receiving.yards], [2001, 3001, 1002]);
  }
});

test("a roster-only player can gain a negative yardage line without a phantom log or undefined rate becoming zero", async () => {
  const playerId = id("Collin Mathews");
  const extra = { playerId, player: "Collin Mathews", rushing: { attempts: 1, yards: -3 }, receiving: { receptions: 0, yards: 0, touchdowns: 0 } };
  const p = getPlayerSeasonStat(playerId, 2026, [{ ...base, players: [extra] }])!;
  assert.ok(hasPlayerStats(p));
  assert.equal(p.gamesRecorded, 0);
  assert.equal(p.rushing.yardsPerCarry, -3);
  assert.equal(p.receiving.yardsPerReception, undefined);
  assert.equal(p.rushing.touchdowns, undefined);
  assert.equal(p.passing.interceptions, undefined);
  assert.equal(p.passing.touchdowns, undefined);
  assert.deepEqual(await getPlayerGameLog(playerId, 2026, getGames()), []);
});

test("homepage separates season and log figures and shows only supported combined values", () => {
  const html = renderToStaticMarkup(AreaLeaders({ players: getPlayerSeasonStats(2026, [base]) }));
  for (const value of ["Season · 13 GP", "3,001", "2,001", "1,002", "2,082", "33+"]) assert.ok(html.includes(value), value);
  assert.ok(!html.includes("1,071")); // receiving total plus stale weekly rushing
});

test("reject duplicate reports, wrong identities, historical aliases and incomplete season cutoffs", () => {
  assert.throws(() => getPlayerSeasonStats(2026, [base, base]), /duplicate season report/);
  for (const bad of [
    { players: [runner, runner] }, { players: [{ ...runner, playerId: qb.playerId }] },
    { players: [{ ...runner, player: "L. Couch", playerId: id("L. Couch") }] },
    { through: "Cisco" }, { teamGames: 10 }, { includesPostseason: false },
    { schoolSlug: "stephenville", through: "Davenport", teamGames: 15 }, // superseded checkpoint
    { schoolSlug: "stamford", through: "Windthorst", teamGames: 12, players: [{ ...receiver, player: "Cason Whitfield", playerId: "stamford-cason-whitfield-2026" }] },
    { schoolSlug: "comanche", through: "Hamilton", teamGames: 10, players: [{ ...receiver, player: "K. Keeter", playerId: "comanche-k-keeter-2026" }] },
  ]) assert.throws(() => getPlayerSeasonStats(2026, [{ ...base, ...bad } as SeasonReport]));
});

test("reject invalid volumes, missing required data and paths that silently erase known incompletions", () => {
  for (const passing of [
    { completions: 5, attempts: 4, yards: 20 }, { completions: 4, attempts: 4, yards: 41 },
    { completions: 4, attempts: 6, yards: 41, gamesPlayed: 14 }, { completions: 4, attempts: 6 },
    { completions: 4, attempts: 6, yards: 41, interceptions: 3 }, { completions: 4, attempts: 6, yards: 41, touchdowns: -1 },
  ]) {
    const row = { player: "Beau Morris", playerId: id("Beau Morris"), passing } as SeasonPlayer;
    assert.throws(() => getPlayerSeasonStats(2026, [{ ...base, players: [row] }]));
  }
});

test("unreported schools, other seasons and players without updates retain their original aggregates", () => {
  const untouched = (p: { playerId: string }) => !base.players.some(row => row.playerId === p.playerId);
  assert.deepEqual(getPlayerSeasonStats(2026, [base]).filter(untouched), getPlayerSeasonStats(2026, []).filter(untouched));
  for (const year of [2025, 2027]) assert.deepEqual(getPlayerSeasonStats(year, [base]), getPlayerSeasonStats(year, []));
});

test("unreported interceptions stay unknown even after weekly zeroes, and a reviewed correction never edits logs", () => {
  const playerId = id("Beau Morris");
  const row = { player: "Beau Morris", playerId, correctionNote: "Synthetic approved reclassification", passing: { completions: 4, attempts: 4, yards: 41 } };
  const season = getPlayerSeasonStat(playerId, 2026, [{ ...base, players: [row] }])!;
  assert.equal(season.passing.interceptions, undefined);
  assert.equal(season.passing.touchdowns, undefined);
  assert.equal(season.passing.completionPercentage, 100);
  assert.equal(getPlayerSeasonStat(playerId, 2026, [])!.passing.attempts, 3);
});

test("the category log count excludes appearances in other roles", () => {
  const player = getPlayerSeasonStat(id("Beau Morris"), 2026, [])!;
  assert.equal(player.gamesRecorded, 5);
  assert.equal(coverageText(player.completeness.passing, player, "passing"), "2 logs");
  assert.equal(coverageText(player.completeness.rushing, player, "rushing"), "4 logs");
});

test("every registered report reaches the public feed with its distinct real game logs", async () => {
  const published = getPlayerSeasonStats();
  const logs = getPlayerSeasonStats(2026, []);
  assert.equal(new Set(published.map(p => p.playerId)).size, published.length);
  if (!seasonReports.length) assert.deepEqual(published, logs);
  for (const report of seasonReports) for (const row of report.players) {
    const p = published.find(p => p.playerId === row.playerId)!;
    const history = await getPlayerGameLog(p.playerId, 2026, getGames());
    assert.equal(p.gamesRecorded, history.length);
    assert.equal(p.gamesRecorded, new Set(history.map(g => g.gameId)).size);
    for (const key of ["passing", "rushing", "receiving"] as const) {
      if (!row[key]) continue;
      assert.equal(p[key].yards, row[key].yards);
      assert.equal(p[key].touchdowns, row[key].touchdowns);
      assert.equal(p.completeness[key].seasonReport?.gamesPlayed, row[key].gamesPlayed);
    }
  }
});

test("partial weekly totals still protect known rushing and receiving touchdowns", () => {
  const check = (player: string, line: Partial<SeasonPlayer>) => {
    const playerId = getPlayerId("stamford", player, 2026);
    const report: SeasonReport = {
      ...base, schoolSlug: "stamford", teamGames: 12, through: "Windthorst",
      players: [{ player, playerId, ...line }],
    };
    return getPlayerSeasonStat(playerId, 2026, [report])!;
  };
  const rushing = { gamesPlayed: 12, attempts: 47, yards: 392 };
  const receiving = { gamesPlayed: 12, receptions: 24, yards: 531 };
  assert.throws(() => check("Slayden Young", { rushing: { ...rushing, touchdowns: 0 } }), /count below logs/);
  assert.throws(() => check("Brennan Armstrong", { receiving: { ...receiving, touchdowns: 0 } }), /count below logs/);
  const runner = check("Slayden Young", { rushing });
  const receiver = check("Brennan Armstrong", { receiving });
  assert.equal(runner.rushing.touchdowns, undefined);
  assert.equal(receiver.receiving.touchdowns, undefined);
  assert.equal(runner.completeness.rushing.status, "partial");
  assert.equal(receiver.receiving.yardsPerReception, 22.1);
});

test("a partial interception log cannot be overwritten with fewer than four verified interceptions", () => {
  const playerId = getPlayerId("stamford", "Miles Follis", 2026);
  const passing = { gamesPlayed: 12, attempts: 275, completions: 187, yards: 3291, touchdowns: 42 };
  const report: SeasonReport = {
    ...base, schoolSlug: "stamford", teamGames: 12, through: "Windthorst",
    players: [{ player: "Miles Follis", playerId, passing: { ...passing, interceptions: 3 } }],
  };
  assert.throws(() => getPlayerSeasonStats(2026, [report]), /count below logs/);
  const accepted = { ...report, players: [{ player: "Miles Follis", playerId, passing: { ...passing, interceptions: 5 } }] };
  assert.equal(getPlayerSeasonStat(playerId, 2026, [accepted])!.passing.completionPercentage, 68);
});

test("yardage without a carry requires evidence, has no YPC and does not qualify for attempt leaderboards", () => {
  const playerId = "albany-colter-edgar-2026";
  const row: SeasonPlayer = {
    playerId, player: "Colter Edgar", newIdentitySource: "Verified roster",
    rushing: { gamesPlayed: 11, attempts: 0, yards: 6, touchdowns: 0 },
  };
  const report: SeasonReport = { ...base, schoolSlug: "albany", teamGames: 11, through: "Crawford", players: [row] };
  assert.throws(() => getPlayerSeasonStats(2026, [report]), /impossible totals/);
  row.rushingYardageSource = "Verified game yardage";
  const season = getPlayerSeasonStat(playerId, 2026, [report])!;
  assert.deepEqual(season.rushing, { attempts: 0, yards: 6, touchdowns: 0, yardsPerCarry: undefined });
  assert.equal(season.gamesRecorded, 0);
  assert.ok(!getRushingLeaders({ minAttempts: 1 }, [report]).some(p => p.playerId === playerId));
  for (const other of [
    { rushing: { gamesPlayed: 0, attempts: 0, yards: 6 } },
    { passing: { completions: 0, attempts: 0, yards: 6 } },
    { receiving: { receptions: 0, yards: 6 } },
  ]) assert.throws(() => getPlayerSeasonStats(2026, [{ ...report, players: [{ ...row, ...other }] }]), /impossible/);
});

test("a documented zero-carry season still needs a correction for a weekly carry and preserves its original profile and game", async () => {
  const playerId = "albany-zane-green-2026";
  const row: SeasonPlayer = {
    playerId, player: "Zane Green", rushingYardageSource: "Season and player reports",
    rushing: { gamesPlayed: 6, attempts: 0, yards: 1, touchdowns: 0 },
  };
  const report: SeasonReport = { ...base, schoolSlug: "albany", teamGames: 11, through: "Crawford", players: [row] };
  assert.throws(() => getPlayerSeasonStats(2026, [report]), /count below logs/);
  row.correctionNote = "Reconciled season credit only";
  const season = getPlayerSeasonStat(playerId, 2026, [report])!;
  assert.equal(season.rushing.yards, 1);
  assert.equal(season.rushing.yardsPerCarry, undefined);
  assert.equal(season.gamesRecorded, 1);
  const logs = await getPlayerGameLog(season.playerId, 2026, getGames());
  assert.equal(logs.length, 1);
  assert.equal(logs[0].gameId, "hawley-at-albany-2026-week-1");
  assert.equal(logs[0].rushing?.attempts, 1);
  assert.equal(logs[0].rushing?.yards, 0);
});

test("Stamford #2 has one season entry, two historical routes and two unchanged receiving logs", async () => {
  const id = "stamford-c-nai-whitfield-2026", alias = "stamford-cason-whitfield-2026";
  const row = { playerId: id, player: "C'nai Whitfield", receiving: { gamesPlayed: 11, receptions: 2, yards: 11 } };
  const report: SeasonReport = { ...base, schoolSlug: "stamford", teamGames: 12, through: "Windthorst", players: [row] };
  const games = getGames();
  const snapshot = JSON.stringify(gameStats);
  const original = await Promise.all([alias, id].map(key => getPlayerGameLog(key, 2026, games, [])));
  assert.deepEqual(original.map(group => group.map(log => log.receiving?.yards)), [[3], [8]]);
  const canonical = getPlayerSeasonStat(id, 2026, [report])!;
  assert.equal(canonical.gamesRecorded, 2);
  assert.deepEqual(canonical.receiving, { receptions: 2, yards: 11, touchdowns: undefined, yardsPerReception: 5.5 });
  for (const key of [alias, id]) {
    assert.deepEqual(getPlayerSeasonStat(key, 2026, [report]), canonical);
    assert.deepEqual(await getPlayerGameLog(key, 2026, games, [report]), original.flat());
  }
  for (const scope of [{}, { schoolSlug: "stamford" }, { districtId: "2a-d2-district-7" }]) {
    const leaders = getReceivingLeaders({ ...scope, minReceptions: 1 }, [report]);
    assert.deepEqual(leaders.filter(p => [id, alias].includes(p.playerId)).map(p => p.playerId), [id]);
  }
  assert.equal(getPlayerSeasonStat(alias, 2026, [])?.playerId, alias);
  assert.deepEqual(getPlayerSeasonStats(2027, [report]), getPlayerSeasonStats(2027, []));
  assert.throws(() => getPlayerSeasonStats(2026, [{ ...report, players: [row, { ...row, playerId: alias }] }]));
  assert.throws(() => getPlayerSeasonStats(2026, [{ ...report, players: [{ ...row, receiving: { receptions: 1, yards: 11 } }] }]), /count below logs/);
  assert.equal(JSON.stringify(gameStats), snapshot);
});

test("Comanche #11 keeps both URLs and three original logs with one eight-catch season line", async () => {
  const id = "comanche-kye-keeter-2026", alias = "comanche-k-keeter-2026";
  const row = { playerId: id, player: "Kye Keeter", receiving: { gamesPlayed: 8, receptions: 8, yards: 97, touchdowns: 1 } };
  const report: SeasonReport = { ...base, schoolSlug: "comanche", teamGames: 10, through: "Hamilton", players: [row] };
  const games = getGames();
  const snapshot = JSON.stringify(gameStats);
  const original = await Promise.all([alias, id].map(key => getPlayerGameLog(key, 2026, games, [])));
  assert.deepEqual(original.map(group => group.map(log => log.receiving?.yards)), [[26], [12, 56]]);
  const canonical = getPlayerSeasonStat(id, 2026, [report])!;
  assert.equal(canonical.gamesRecorded, 3);
  assert.equal(canonical.completeness.receiving.seasonReport?.gamesPlayed, 8);
  assert.deepEqual(canonical.receiving, { receptions: 8, yards: 97, touchdowns: 1, yardsPerReception: 12.1 });
  for (const key of [alias, id]) {
    assert.deepEqual(getPlayerSeasonStat(key, 2026, [report]), canonical);
    assert.deepEqual(await getPlayerGameLog(key, 2026, games, [report]), original.flat());
    assert.equal(getPlayerSeasonStat(key, 2026, [])?.playerId, key);
  }
  for (const scope of [{}, { schoolSlug: "comanche" }, { districtId: "3a-d2-district-5" }]) {
    const leaders = getReceivingLeaders({ ...scope, minReceptions: 1 }, [report]);
    assert.deepEqual(leaders.filter(p => [id, alias].includes(p.playerId)).map(p => p.playerId), [id]);
  }
  assert.throws(() => getPlayerSeasonStats(2026, [{ ...report, players: [row, { ...row, playerId: alias }] }]));
  for (const receiving of [{ ...row.receiving, receptions: 6 }, { ...row.receiving, touchdowns: 0 }]) {
    assert.throws(() => getPlayerSeasonStats(2026, [{ ...report, players: [{ ...row, receiving }] }]), /count below logs/);
  }
  assert.deepEqual(getPlayerSeasonStats(2027, [report]), getPlayerSeasonStats(2027, []));
  assert.equal(JSON.stringify(gameStats), snapshot);
});

test("Cisco #30 roster variant resolves only with a sourced rushing report and creates no logs", async () => {
  const alias = "cisco-jayen-brackeen-2026", id = "cisco-javen-brackeen-2026";
  const row = { playerId: id, player: "Javen Brackeen", newIdentitySource: "Roster and individual report",
    rushing: { gamesPlayed: 4, attempts: 4, yards: 15, touchdowns: 1 } };
  const report: SeasonReport = { ...base, schoolSlug: "cisco", teamGames: 13, through: "Muenster", players: [row] };
  assert.equal(getPlayerSeasonStat(alias, 2026, [])?.playerId === id, false);
  const real = getPlayerSeasonStat(id, 2026, [report])!;
  assert.equal(real.gamesRecorded, 0);
  assert.equal(real.rushing.yardsPerCarry, 3.8);
  assert.deepEqual(getPlayerSeasonStat(alias, 2026, [report]), real);
  assert.deepEqual(await getPlayerGameLog(alias, 2026, getGames(), [report]), []);
  assert.equal(getRushingLeaders({ schoolSlug: "cisco", minAttempts: 1 }, [report]).filter(p => [alias, id].includes(p.playerId)).length, 1);
  assert.throws(() => getPlayerSeasonStats(2026, [{ ...report, players: [row, { ...row, playerId: alias, player: "Jayen Brackeen" }] }]), /Unresolved identity/);
  assert.deepEqual(getPlayerSeasonStats(2027, [report]), getPlayerSeasonStats(2027, []));
});

test("matching yardage shares a rank without reordering players or assigning ranks to unknown values", () => {
  const values = [3291, 1926, 1925, 1920, 1920, 1850, 0, 0, -1, undefined];
  assert.deepEqual(values.map((_, i) => competitionRank(values, i, v => v)), [1, 2, 3, 4, 4, 6, 7, 7, 9, undefined]);
  assert.equal(competitionRank(values, -1, v => v), undefined);
  const passing = getPassingLeaders({ minAttempts: 1 });
  for (const playerId of ["albany-clay-chapman-2026", "cisco-colby-mcilroy-2026"]) {
    const index = passing.findIndex(row => row.playerId === playerId);
    assert.equal(passing[index]?.passing.yards, 1920);
    assert.equal(competitionRank(passing, index, row => row.passing.yards),
      passing.filter(row => row.passing.yards > 1920).length + 1);
  }
});


const stephenvilleFinal = seasonReports.find(r => r.schoolSlug === "stephenville")!;

// Source: owner-supplied final MaxPreps tables on Dec 21, through Lindale.
// Each category has its own actual GP; the team played 16 games.
const stephenvilleExpected = {
  passing: [
    ["grayson-copeland", 9, 8, 11, 96, 1, 0],
    ["trot-jordan", 16, 212, 308, 4058, 48, 7],
  ],
  rushing: [
    ["zyler-mcclendon", 11, 190, 1367, 18],
    ["grayson-copeland", 9, 7, 19, 1],
    ["karson-bernal", 16, 40, 193, 1],
    ["mason-shaver", 7, 21, 116, 1],
    ["caleb-gleason", 11, 89, 614, 5],
    ["trot-jordan", 16, 94, 867, 17],
    ["carter-vanzandt", 16, 14, 60, 4],
    ["hunter-langford", 9, 2, 15, 0],
    ["caden-monk", 16, 2, 17, 0],
    ["gael-nunez", 2, 1, 3, 0],
  ],
  receiving: [
    ["zyler-mcclendon", 11, 12, 127, 0],
    ["jhett-banuelos", 10, 17, 249, 2],
    ["daniel-cervantes", 14, 1, 15, 1],
    ["mason-shaver", 7, 3, 40, 0],
    ["adan-jergins", 16, 56, 1465, 23],
    ["pecos-tally", 12, 24, 398, 3],
    ["caleb-gleason", 11, 4, 28, 0],
    ["caden-monk", 16, 91, 1705, 17],
    ["hudson-devivo", 4, 5, 55, 2],
    ["kendall-douglas", 5, 6, 72, 1],
  ],
} as const;

test("Stephenville final cumulative report contains the exact 22 source lines and 16 existing identities", () => {
  const report = stephenvilleFinal;
  assert.equal(report.checkpointDate, undefined);
  assert.equal(report.teamGames, 16);
  assert.equal(report.through, "Lindale");
  assert.equal(report.includesPostseason, true);
  assert.equal(seasonReports.filter(r => r.schoolSlug === "stephenville").length, 1);
  assert.equal(report.players.length, 16);
  assert.equal(new Set(report.players.map(p => p.playerId)).size, 16);
  assert.equal(report.players.reduce((n, p) => n + Number(!!p.passing) + Number(!!p.rushing) + Number(!!p.receiving), 0), 22);
  const find = (slug: string) => report.players.find(p => p.playerId === `stephenville-${slug}-2026`)!;
  for (const [slug, gp, completions, attempts, yards, touchdowns, interceptions] of stephenvilleExpected.passing) {
    assert.deepEqual(find(slug).passing, { gamesPlayed: gp, completions, attempts, yards, touchdowns, interceptions });
  }
  for (const [slug, gp, attempts, yards, touchdowns] of stephenvilleExpected.rushing) {
    assert.deepEqual(find(slug).rushing, { gamesPlayed: gp, attempts, yards, touchdowns });
  }
  for (const [slug, gp, receptions, yards, touchdowns] of stephenvilleExpected.receiving) {
    assert.deepEqual(find(slug).receiving, { gamesPlayed: gp, receptions, yards, touchdowns });
  }
});

test("Stephenville final cumulative data reconciles independently without inventing a reception or altering other schools", () => {
  const without = seasonReports.filter(r => r.schoolSlug !== "stephenville");
  const before = getPlayerSeasonStats(2026, without);
  const after = getPlayerSeasonStats();
  assert.deepEqual(after.filter(p => p.schoolSlug !== "stephenville"), before.filter(p => p.schoolSlug !== "stephenville"));
  const rows = after.filter(p => p.schoolSlug === "stephenville");
  const sum = (pick: (p: typeof rows[number]) => number) => rows.reduce((n, p) => n + pick(p), 0);
  assert.deepEqual([sum(p => p.passing.completions), sum(p => p.passing.attempts), sum(p => p.passing.yards), sum(p => p.passing.touchdowns ?? 0), sum(p => p.passing.interceptions ?? 0)], [220, 319, 4154, 49, 7]);
  assert.deepEqual([sum(p => p.rushing.attempts), sum(p => p.rushing.yards), sum(p => p.rushing.touchdowns ?? 0)], [460, 3271, 47]);
  assert.deepEqual([sum(p => p.receiving.receptions), sum(p => p.receiving.yards), sum(p => p.receiving.touchdowns ?? 0)], [219, 4154, 49]);
  assert.equal(sum(p => p.passing.yards + p.rushing.yards), 7425);
  for (const row of stephenvilleFinal.players) {
    const player = rows.find(p => p.playerId === row.playerId)!;
    assert.equal(player.player, row.player);
    for (const category of ["passing", "rushing", "receiving"] as const) {
      const line = row[category];
      if (!line) continue;
      const coverage = player.completeness[category].seasonReport!;
      assert.equal(coverage.teamGames, 16);
      assert.equal(coverage.through, "Lindale");
      assert.equal(coverage.gamesPlayed, line.gamesPlayed);
      assert.equal(coverage.checkpointDate, undefined);
      for (const [field, value] of Object.entries(line)) {
        if (field === "gamesPlayed") continue;
        assert.equal((player[category] as Record<string, number | undefined>)[field], value, `${row.playerId} ${category} ${field}`);
      }
      assert.equal(coverageText(player.completeness[category], player, category), `Season · ${line.gamesPlayed} GP`);
    }
    assert.equal(playerCheckpointLabel(player), undefined);
  }
  for (const year of [2025, 2027]) assert.deepEqual(getPlayerSeasonStats(year, seasonReports), getPlayerSeasonStats(year, without));
});

test("Stephenville final report preserves real individual game histories and player URLs, not invented championship logs", async () => {
  const without = seasonReports.filter(r => r.schoolSlug !== "stephenville");
  const snapshot = JSON.stringify(gameStats);
  const games = getGames();
  const loggedGames = new Set<string>();
  for (const row of stephenvilleFinal.players) {
    const oldLogs = await getPlayerGameLog(row.playerId, 2026, games, without);
    const newLogs = await getPlayerGameLog(row.playerId, 2026, games);
    assert.deepEqual(newLogs, oldLogs, row.playerId);
    newLogs.forEach(entry => loggedGames.add(entry.gameId));
    assert.equal(getPlayerSeasonStat(row.playerId)?.gamesRecorded, oldLogs.length);
    const profile = await playerMetadata({ params: Promise.resolve({ playerId: row.playerId }) });
    assert.equal(profile.alternates?.canonical, `/players/${row.playerId}`);
  }
  assert.equal(loggedGames.size, 7);
  const qb = getPlayerSeasonStat("stephenville-trot-jordan-2026")!;
  assert.equal(qb.gamesRecorded, 7);
  assert.equal(qb.passing.yards, 4058);
  assert.equal(qb.rushing.yards, 867);
  assert.equal(qb.passing.completionPercentage, 68.8);
  assert.equal(getPlayerSeasonStat("stephenville-daniel-cervantes-2026")!.gamesRecorded, 0);
  assert.equal(JSON.stringify(gameStats), snapshot);
});

test("Stephenville final report refuses stale checkpoints, incomplete cutoffs and duplicate reports", () => {
  const report = stephenvilleFinal;
  const without = seasonReports.filter(r => r.schoolSlug !== "stephenville");
  for (const invalid of [
    { teamGames: 15, through: "Davenport", checkpointDate: "2026-12-12" },
    { teamGames: 15, through: "Davenport" },
    { checkpointDate: "2026-12-19" },
    { teamGames: 15 },
    { through: "Davenport" },
    { includesPostseason: false },
  ]) {
    assert.throws(() => getPlayerSeasonStats(2026, [...without, { ...report, ...invalid } as SeasonReport]), /Invalid, provisional or duplicate season report/);
  }
  assert.throws(() => getPlayerSeasonStats(2026, [...seasonReports, report]), /duplicate season report/);
});

test("Stephenville school and area leaderboard rendering shows final season values and seven of sixteen real logs", async () => {
  const school = "stephenville";
  const districtId = getSchoolBySlug(school)!.districtId;
  for (const scope of [{ schoolSlug: school }, { districtId }, {}]) {
    const qb = getPassingLeaders({ ...scope, minAttempts: 1 }).filter(p => p.playerId === "stephenville-trot-jordan-2026");
    const rb = getRushingLeaders({ ...scope, minAttempts: 1 }).filter(p => p.playerId === "stephenville-zyler-mcclendon-2026");
    const wr = getReceivingLeaders({ ...scope, minReceptions: 1 }).filter(p => p.playerId === "stephenville-caden-monk-2026");
    assert.deepEqual(qb.map(p => p.passing.yards), [4058]);
    assert.deepEqual(rb.map(p => p.rushing.yards), [1367]);
    assert.deepEqual(wr.map(p => p.receiving.yards), [1705]);
  }
  const schoolHtml = renderToStaticMarkup(await SchoolTeamLeaders({ schoolSlug: school }));
  for (const value of ["4,058 YDS", "1,367 YDS", "1,705 YDS", "1,465 YDS", "Season · 16 GP", "Season · 11 GP", "7/16 finals with logs"]) assert.ok(schoolHtml.includes(value), value);
  assert.ok(!schoolHtml.includes("Championship not included"));
  assert.ok(!schoolHtml.includes("Through Dec 12"));
  const areaHtml = renderToStaticMarkup(AreaLeaders({ players: getPlayerSeasonStats() }));
  for (const value of ["4,058", "1,705", "Season · 16 GP"]) assert.ok(areaHtml.includes(value), value);
  assert.ok(!areaHtml.includes("Through Dec 12"));
});
