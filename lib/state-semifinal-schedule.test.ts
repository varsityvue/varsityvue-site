import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import schedules from "@/data/playoff-state-semifinals-2026.json";
import areaWinners from "@/data/playoff-regional-semifinals-2026.json";
import regionalWinners from "@/data/playoff-regional-finals-2026.json";
import { buildBracketLayout } from "./playoff-bracket-layout";
import { getGames, getGamesForSchool } from "./games";
import { gameSiteLabel } from "./game-site-presentation";
import { formatPlayoffKickoff } from "./playoffs";
import { getSchoolBySlug } from "./schools";
import { getSchoolLogoPath } from "@/data/school-logos";

const now = new Date("2026-12-06T14:00:00Z");
const games = getGames(now);
const winners = new Map<string, string>();
for (const r of areaWinners) r.bracketOrderSchoolSlugs.forEach((slug, i) => winners.set(`2026-area-${r.division.toLowerCase()}-${r.region.toLowerCase()}-${r.regionSlot * 2 - 1 + i}`, slug));
for (const r of regionalWinners) r.bracketOrderSchoolSlugs.forEach((slug, i) => winners.set(`2026-regional-semifinal-${r.division.toLowerCase()}-${r.region.toLowerCase()}-${i + 1}`, slug));
for (const r of schedules) r.bracketOrderSchoolSlugs.forEach((slug, i) => winners.set(`2026-regional-final-${r.division.toLowerCase()}-${r.regions[i].toLowerCase()}-1`, slug));
const scored = games.map(g => winners.has(g.id) ? { ...g, status: "final" as const, publicScoreVerified: true, homeScore: Number(winners.get(g.id) === g.homeSchoolSlug), awayScore: Number(winners.get(g.id) === g.awaySchoolSlug) } : g);

test("twelve unique statewide slots link region winners, both school hubs and score-reporting identities", () => {
  assert.equal(schedules.length, 12);
  assert.equal(new Set(schedules.flatMap(r => r.bracketOrderSchoolSlugs)).size, 24);
  for (const r of schedules) {
    const g = games.find(g => g.id === r.gameId)!;
    const node = buildBracketLayout(r.division, scored).nodes.find(n => n.game?.id === g.id);
    assert.equal(node?.round, 4); assert.equal(g.week, 16);
    assert.deepEqual(node?.teams, r.bracketOrderSchoolSlugs.map(s => s === g.homeSchoolSlug ? g.homeTeam : g.awayTeam));
    assert.deepEqual(node.sources, r.regions.map(region => ["I","II","III","IV"].indexOf(region) + "-3-0"));
    for (const slug of r.bracketOrderSchoolSlugs) {
      assert.ok(getSchoolBySlug(slug), slug);
      assert.equal(getGamesForSchool(slug, now).filter(game => game.id === g.id).length, 1);
      const logo = getSchoolLogoPath(slug); if (logo) assert.ok(readFileSync("public" + logo).length);
    }
    assert.equal(g.status, "upcoming"); assert.equal(g.isNeutralSite, true);
    if (!r.homeAwayConfirmed) assert.equal(gameSiteLabel(g, true), "Neutral site");
    const expectedLinks = [
      ...r.broadcastLinks.map(link => ["type" in link ? link.type : "stream", link.provider, link.url]),
      ...r.ticketLinks.map(link => ["tickets", link.label, link.url]),
    ];
    assert.deepEqual(g.mediaLinks?.map(link => [link.type, link.label, link.url]) ?? [], expectedLinks);
  }
  assert.match(formatPlayoffKickoff("2026-12-10"), /Time TBD/);
});

test("production registration rejects changed winners and conflicting slots, then reruns without changing scores", async () => {
  const sql = readFileSync("docs/release-sql/2026-state-semifinal-score-identities.sql", "utf8");
  const db = new PGlite();
  try {
    await db.exec(`create schema private; create table private.canonical_game_identity(game_id text primary key, away_school_slug text, home_school_slug text);
      create table game_state(game_id text primary key, away_school_slug text, home_school_slug text, status text, verified boolean, result_type text, away_score int, home_score int);
      create table score_submissions(game_id text); create table internal_score_submissions(game_id text);`);
    for (const g of scored.filter(g => g.playoff?.round === "Regional Final")) {
      await db.query("insert into private.canonical_game_identity values ($1,$2,$3)", [g.id,g.awaySchoolSlug,g.homeSchoolSlug]);
      await db.query("insert into game_state values ($1,$2,$3,'final',true,'played',$4,$5)", [g.id,g.awaySchoolSlug,g.homeSchoolSlug,g.awayScore,g.homeScore]);
    }
    const parent = [...winners.keys()].find(id => id.startsWith("2026-regional-final"))!;
    await db.query("update game_state set verified=false where game_id=$1",[parent]);
    await assert.rejects(db.exec(sql),/winners/); await db.exec("rollback");
    await db.query("update game_state set verified=true where game_id=$1",[parent]);
    await db.query("insert into private.canonical_game_identity values ($1,'x','y')",[schedules[0].gameId]);
    await assert.rejects(db.exec(sql),/identity conflicts/); await db.exec("rollback");
    await db.query("delete from private.canonical_game_identity where game_id=$1",[schedules[0].gameId]);
    const snapshot = async () => (await db.query("select * from game_state order by game_id")).rows;
    const previous = await snapshot();
    await db.exec(sql); await db.exec(sql);
    const ids = (await db.query("select * from private.canonical_game_identity where game_id like '2026-state-semifinal-%' order by game_id")).rows;
    assert.deepEqual(ids, games.filter(g => g.playoff?.round === "State Semifinal").map(g => ({game_id:g.id, away_school_slug:g.awaySchoolSlug, home_school_slug:g.homeSchoolSlug})).sort((a,b)=>a.game_id.localeCompare(b.game_id)));
    assert.deepEqual(await snapshot(), previous);
  } finally { await db.close(); }
});

test("verified December 7 NFHS semifinal destinations retain matchup identity and distinct feeds", () => {
  const expected = [
    ["2a-d1-2", "san-augustine", "shiner", "gam17646f1180", "NFHS Network (Subscription)"],
    ["2a-d1-2", "san-augustine", "shiner", "gamecc8062923", "NFHS Network (Shiner broadcast; subscription)"],
    ["2a-d2-1", "gruver", "windthorst", "game457035168", "NFHS Network (UIL semifinal; subscription)"],
    ["2a-d2-2", "collinsville", "bremond", "gam63779c5fa4", "NFHS Network (Subscription)"],
    ["3a-d1-2", "columbus", "yoakum", "gam4b40588394", "NFHS Network (Subscription)"],
    ["3a-d2-1", "canadian", "bells", "gam123dc04fdc", "NFHS Network (Subscription)"],
    ["3a-d2-2", "jefferson", "east-bernard", "gam1bca33b36b", "NFHS Network (Subscription)"],
    ["4a-d1-2", "stephenville", "comal-davenport", "gamdaa6209979", "NFHS Network (Stephenville broadcast; subscription)"],
    ["4a-d1-2", "stephenville", "comal-davenport", "gamf9432c2713", "NFHS Network (Subscription)"],
    ["4a-d2-1", "brock", "carthage", "gam06e3f1fe7c", "NFHS Network (Brock broadcast; subscription)"],
    ["4a-d2-1", "brock", "carthage", "gam86767a0c31", "NFHS Network (Carthage broadcast; subscription)"],
  ] as const;
  for (const [slot, first, second, event, label] of expected) {
    const g = games.find(game => game.id === "2026-state-semifinal-" + slot)!;
    assert.deepEqual(new Set([g.awaySchoolSlug, g.homeSchoolSlug]), new Set([first, second]));
    const url = "https://www.nfhsnetwork.com/events/uil/" + event;
    assert.deepEqual(g.mediaLinks?.filter(link => link.url === url), [{ type: "stream", label, url }]);
    assert.equal(games.filter(game => game.mediaLinks?.some(link => link.url === url)).length, 1);
  }
  const springtown = games.find(game => game.id === "2026-state-semifinal-4a-d1-1")!;
  assert.ok(springtown.mediaLinks?.some(link => link.type === "radio" && link.url === "https://onthecall.net/"));
  for (const row of schedules) {
    assert.equal(new Set(row.broadcastLinks.map(link => link.url)).size, row.broadcastLinks.length);
  }
});


test("Robinson district-announced semifinal video and radio destinations retain matchup and access labels", () => {
  const g = games.find(game => game.id === "2026-state-semifinal-4a-d2-2")!;
  assert.deepEqual(new Set([g.awaySchoolSlug, g.homeSchoolSlug]), new Set(["west-orange-stark", "robinson"]));
  const expected = [
    { type: "stream", label: "Dave Campbell's Texas Sports (Free video; YouTube channel)", url: "https://www.youtube.com/@DaveCampbells" },
    { type: "radio", label: "Rocket Vision / Rogue Media (Audio; access unconfirmed)", url: "https://www.risdweb.org/page/livestream" },
  ];
  for (const link of expected) {
    assert.deepEqual(g.mediaLinks?.filter(item => item.url === link.url), [link]);
  }
});

test("Springtown–Lindale UIL semifinal event preserves existing video and radio destinations", () => {
  const g = games.find(game => game.id === "2026-state-semifinal-4a-d1-1")!;
  assert.deepEqual(new Set([g.awaySchoolSlug, g.homeSchoolSlug]), new Set(["springtown", "lindale"]));
  const expected = [
    { type: "radio", label: "OnTheCall.net (Free audio)", url: "https://onthecall.net/" },
    { type: "stream", label: "NFHS Network (Subscription)", url: "https://www.nfhsnetwork.com/events/springtown-high-school-springtown-tx/gam9f6f4778d1" },
    { type: "stream", label: "NFHS Network (UIL semifinal; subscription)", url: "https://www.nfhsnetwork.com/events/uil/gam2f3c571e36" },
  ];
  for (const link of expected) assert.deepEqual(g.mediaLinks?.filter(item => item.url === link.url), [link]);
  assert.equal(games.filter(game => game.mediaLinks?.some(link => link.url === "https://www.nfhsnetwork.com/events/uil/gam2f3c571e36")).length, 1);
});

test("All twelve championship matchups use the UIL time slots and resolve on both team hubs", () => {
  const slots = [
    ["5a-d2", "mansfield-timberview", "fort-bend-crawford", "2026-12-18T11:00:00-06:00"],
    ["6a-d2", "north-crowley", "sheldon-king", "2026-12-18T19:00:00-06:00"],
    ["5a-d1", "frisco-lone-star", "smithson-valley", "2026-12-19T11:00:00-06:00"],
    ["6a-d1", "allen", "katy", "2026-12-19T19:00:00-06:00"],
    ["1a-d2", "matador-motley-county", "strawn", "2026-12-16T11:00:00-06:00"],
    ["1a-d1", "jayton", "gordon", "2026-12-16T14:00:00-06:00"],
    ["2a-d2", "windthorst", "bremond", "2026-12-16T19:00:00-06:00"],
    ["2a-d1", "muenster", "shiner", "2026-12-17T15:00:00-06:00"],
    ["3a-d1", "gunter", "columbus", "2026-12-17T19:00:00-06:00"],
    ["3a-d2", "canadian", "jefferson", "2026-12-17T11:00:00-06:00"],
    ["4a-d2", "brock", "robinson", "2026-12-18T15:00:00-06:00"],
    ["4a-d1", "lindale", "stephenville", "2026-12-19T15:00:00-06:00"],
  ] as const;
  for (const [division, first, second, kickoff] of slots) {
    const id = "2026-state-championship-" + division;
    const game = games.find(candidate => candidate.id === id);
    assert.ok(game);
    assert.equal(game.playoff?.round, "State Championship");
    assert.equal(game.week, 17);
    assert.equal(game.kickoff, kickoff);
    assert.equal(game.venue, "AT&T Stadium, Arlington, TX");
    assert.equal(game.isNeutralSite, true);
    assert.equal(game.designatedSidesConfirmed, false);
    assert.deepEqual([game.awaySchoolSlug, game.homeSchoolSlug], [first, second]);
    for (const team of [first, second]) {
      assert.equal(getGamesForSchool(team, now).filter(candidate => candidate.id === id).length, 1);
    }
  }
});
