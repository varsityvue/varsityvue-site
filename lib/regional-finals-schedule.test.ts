import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import finals from "../data/playoff-regional-finals-2026.json";
import semifinals from "../data/playoff-regional-semifinals-2026.json";
import { getGames, getGamesForSchool } from "./games";
import { buildBracketLayout } from "./playoff-bracket-layout";
import { gameOpponentPrefix, gameSiteLabel } from "./game-site-presentation";

const asOf = new Date("2026-11-28T12:00:00-06:00");
const catalog = getGames(asOf);
const semifinalId = (division: string, region: string, slot: number) =>
  `2026-regional-semifinal-${division.toLowerCase()}-${region.toLowerCase()}-${slot}`;

test("regional finals connect both verified semifinal winners, their school schedules and the correct bracket region", () => {
  const winners = new Map<string, string>();
  for (const row of semifinals) {
    row.bracketOrderSchoolSlugs.forEach((slug, index) => {
      winners.set(`2026-area-${row.division.toLowerCase()}-${row.region.toLowerCase()}-${row.regionSlot * 2 - 1 + index}`, slug);
    });
  }
  for (const row of finals) {
    row.bracketOrderSchoolSlugs.forEach((slug, index) => winners.set(semifinalId(row.division, row.region, index + 1), slug));
  }
  const withResults = catalog.map(game => {
    const winner = winners.get(game.id);
    if (!winner) return game;
    assert.ok(game.homeSchoolSlug === winner || game.awaySchoolSlug === winner, game.id);
    return { ...game, status: "final" as const, publicScoreVerified: true,
      homeScore: Number(game.homeSchoolSlug === winner), awayScore: Number(game.awaySchoolSlug === winner) };
  });
  for (const row of finals) {
    const regionIndex = ["I", "II", "III", "IV"].indexOf(row.region);
    const node = buildBracketLayout(row.division, withResults).nodes.find(n => n.region === regionIndex && n.round === 3);
    const game = node?.game;
    assert.equal(game?.id, row.gameId);
    assert.ok(game);
    assert.equal(game.week, 15);
    assert.equal(game.playoff?.round, "Regional Final");
    assert.equal(game.kickoff, row.kickoff ?? row.date);
    assert.equal(game.venue, [row.venue, row.city, row.state].join(", "));
    assert.equal(game.venueAddress, row.venueAddress);
    assert.equal(game.designatedSidesConfirmed, row.homeAwayConfirmed);
    if (!row.homeAwayConfirmed && row.neutralSite) {
      assert.equal(gameOpponentPrefix(game), "vs.");
      assert.equal(gameSiteLabel(game, true), "Neutral site");
      assert.equal(gameSiteLabel(game, false), "Neutral site");
    }
    for (const slug of row.bracketOrderSchoolSlugs) {
      assert.equal(getGamesForSchool(slug, asOf).filter(g => g.id === row.gameId).length, 1);
    }
    const pendingId = semifinalId(row.division, row.region, 1);
    const pending = withResults.map(g => g.id === pendingId ? { ...g, publicScoreVerified: false } : g);
    assert.equal(buildBracketLayout(row.division, pending).nodes.find(n => n.id === node!.id)?.game, undefined);
  }
});

test("Muenster is designated home against Mason without changing bracket order", () => {
  const row = finals.find(entry => entry.gameId === "2026-regional-final-2a-d1-ii-1")!;
  assert.deepEqual(row.bracketOrderSchoolSlugs, ["muenster", "mason"]);
  const game = catalog.find(entry => entry.id === row.gameId)!;
  assert.equal(game.homeSchoolSlug, "muenster");
  assert.equal(game.awaySchoolSlug, "mason");
  assert.equal(game.isNeutralSite, true);
  assert.equal(game.designatedSidesConfirmed, true);
  assert.equal(gameOpponentPrefix(game), "vs.");
  assert.equal(gameSiteLabel(game, true), "Designated home · Neutral site");
  assert.equal(gameSiteLabel(game, false), "Designated away · Neutral site");
});

test("the regional final Game Centers expose verified, game-specific fan links", () => {
  const santo = catalog.find(game => game.id === "2026-regional-final-2a-d2-ii-1")!;
  assert.equal(santo.venue, "Ram Stadium, Mineral Wells, TX");
  assert.deepEqual(santo.mediaLinks, [{
    type: "stream",
    label: "NFHS Network (Subscription)",
    url: "https://www.nfhsnetwork.com/events/windthorst-windthorst-tx/gamd677ac6f38",
  }, {
    type: "stream",
    label: "NFHS Network / Dave Campbell’s (Subscription)",
    url: "https://www.nfhsnetwork.com/events/dave-campbells-texas-sports/gamca73d102fd",
  }]);

  const canadian = catalog.find(game => game.id === "2026-regional-final-3a-d2-i-1")!;
  assert.deepEqual(canadian.mediaLinks?.filter(link => link.type === "tickets"), [{
    type: "tickets",
    label: "Tickets",
    url: "https://events.hometownticketing.com/boxoffice/vernonisd/L2VtYmVkL2V2ZW50LzQ3Mg==",
  }]);

  const maypearl = catalog.find(game => game.id === "2026-regional-final-3a-d2-ii-1")!;
  assert.deepEqual(maypearl.mediaLinks?.filter(link => link.type === "tickets"), [{
    type: "tickets",
    label: "Tickets",
    url: "https://events.hometownticketing.com/boxoffice/rcisd/L2VtYmVkL2V2ZW50LzExOTM%3D",
  }]);

  const muenster = catalog.find(game => game.id === "2026-regional-final-2a-d1-ii-1")!;
  assert.ok(muenster.mediaLinks?.some(link => link.type === "tickets" && link.url === "https://events.hometownticketing.com/boxoffice/stephenvilleisd/L2VtYmVkL2V2ZW50LzEyMw%3D%3D"));
  assert.equal(muenster.mediaLinks?.length, 2);
  /* preserved ticket expectation */
  assert.deepEqual(muenster.mediaLinks?.filter(link => link.type === "tickets"), [{
    type: "tickets",
    label: "Tickets",
    url: "https://events.hometownticketing.com/boxoffice/stephenvilleisd/L2VtYmVkL2V2ZW50LzEyMw%3D%3D",
  }]);
});

test("six additional regional finals expose subscription streams", () => {
  const expected = [
  [
    "2026-regional-final-2a-d1-ii-1",
    "https://www.nfhsnetwork.com/events/uil/gam248814af0b"
  ],
  [
    "2026-regional-final-4a-d1-iii-1",
    "https://www.nfhsnetwork.com/events/uil/gam9d7658fb81"
  ],
  [
    "2026-regional-final-4a-d2-i-1",
    "https://www.nfhsnetwork.com/events/uil/gama5fae4a5c7"
  ],
  [
    "2026-regional-final-2a-d2-iii-1",
    "https://www.nfhsnetwork.com/events/uil/gam58529cb6e4"
  ],
  [
    "2026-regional-final-2a-d1-i-1",
    "https://get.nfhsnetwork.com/events/uil/gameac89b6e38"
  ],
  [
    "2026-regional-final-2a-d2-iv-1",
    "https://www.nfhsnetwork.com/events/uil/gam634f0a155f"
  ]
];
  for (const [id, url] of expected) {
    const game = catalog.find(entry => entry.id === id)!;
    assert.ok(game.mediaLinks?.some(link => link.type === "stream" && link.label === "NFHS Network (Subscription)" && link.url === url), id);
  }
});

async function seedRegionalSemifinals(db: PGlite) {
  await db.exec(`
    create schema private;
    create table private.canonical_game_identity(game_id text primary key, away_school_slug text, home_school_slug text);
    create table public.game_state(game_id text primary key, away_school_slug text, home_school_slug text,
      status text, verified boolean, result_type text, away_score int, home_score int);
    create table public.score_submissions(game_id text);
    create table public.internal_score_submissions(game_id text);`);
  for (const row of finals) {
    for (const [idx, winner] of row.bracketOrderSchoolSlugs.entries()) {
      const parent = catalog.find(g => g.id === semifinalId(row.division, row.region, idx + 1))!;
      const identity = [parent.id, parent.awaySchoolSlug!, parent.homeSchoolSlug!];
      await db.query("insert into private.canonical_game_identity values ($1,$2,$3)", identity);
      await db.query("insert into public.game_state values ($1,$2,$3,'final',true,'played',$4,$5)",
        [...identity, Number(parent.awaySchoolSlug === winner), Number(parent.homeSchoolSlug === winner)]);
    }
  }
}

test("first six score identities require both semifinal winners and register once", async () => {
  const sql = readFileSync("docs/release-sql/2026-regional-final-first-six-score-identities.sql", "utf8");
  const db = new PGlite();
  try {
    await seedRegionalSemifinals(db);
    const parentId = "2026-regional-semifinal-3a-d1-i-1";
    await db.query("update public.game_state set verified=false where game_id=$1", [parentId]);
    await assert.rejects(db.exec(sql), /Semifinal winners/);
    await db.exec("rollback");
    await db.query("update public.game_state set verified=true where game_id=$1", [parentId]);
    await db.exec(sql);
    await db.exec(sql);
    const result = await db.query<{ game_id: string; away_school_slug: string; home_school_slug: string }>(
      "select * from private.canonical_game_identity where game_id like '2026-regional-final-%' order by game_id");
    assert.equal(result.rows.length, 6);
    for (const row of result.rows) {
      const game = catalog.find(g => g.id === row.game_id)!;
      assert.equal(row.away_school_slug, game.awaySchoolSlug);
      assert.equal(row.home_school_slug, game.homeSchoolSlug);
    }
    await db.query("update private.canonical_game_identity set away_school_slug='other' where game_id=$1", [result.rows[0].game_id]);
    await assert.rejects(db.exec(sql), /identity conflicts/);
    await db.exec("rollback");
  } finally {
    await db.close();
  }
});

test("the other 18 score slots reject conflicts and preserve prior registrations and scoring activity", async () => {
  const firstSix = readFileSync("docs/release-sql/2026-regional-final-first-six-score-identities.sql", "utf8");
  const remaining = readFileSync("docs/release-sql/2026-regional-final-remaining-eighteen-score-identities.sql", "utf8");
  const db = new PGlite();
  const identities = async () => (await db.query<{ game_id: string; away_school_slug: string; home_school_slug: string }>(
    "select * from private.canonical_game_identity where game_id like '2026-regional-final-%' order by game_id"
  )).rows;
  const rejectRegistration = async (message: RegExp) => {
    const before = await identities();
    await assert.rejects(db.exec(remaining), message);
    await db.exec("rollback");
    assert.deepEqual(await identities(), before);
  };

  try {
    await seedRegionalSemifinals(db);
    await db.exec(firstSix);
    const original = await identities();
    assert.equal(original.length, 6);
    const target = "2026-regional-final-4a-d2-ii-1";
    const parent = "2026-regional-semifinal-4a-d2-ii-2";

    await db.query("update public.game_state set verified=false where game_id=$1", [parent]);
    await rejectRegistration(/Semifinal winners/);
    await db.query("update public.game_state set verified=true, away_score=home_score, home_score=away_score where game_id=$1", [parent]);
    await rejectRegistration(/Semifinal winners/);
    await db.query("update public.game_state set away_score=home_score, home_score=away_score where game_id=$1", [parent]);

    await db.query("insert into private.canonical_game_identity values ($1,'gilmer','carthage')", [target]);
    await rejectRegistration(/identity conflicts/);
    await db.query("delete from private.canonical_game_identity where game_id=$1", [target]);
    const alternate = "2026-regional-final-duplicate";
    await db.query("insert into private.canonical_game_identity values ($1,'other','gilmer')", [alternate]);
    await rejectRegistration(/identity conflicts/);
    await db.query("delete from private.canonical_game_identity where game_id=$1", [alternate]);

    for (const table of ["game_state", "score_submissions", "internal_score_submissions"]) {
      await db.query(`insert into public.${table} (game_id) values ($1)`, [target]);
      await rejectRegistration(/activity predates registration/);
      await db.query(`delete from public.${table} where game_id=$1`, [target]);
    }

    // Simulate a previously registered game with live scores and both submission types.
    await db.query("insert into private.canonical_game_identity values ($1,'carthage','gilmer')", [target]);
    await db.query("insert into public.game_state values ($1,'gilmer','carthage','live',true,'played',7,14)", [target]);
    await rejectRegistration(/score state has conflicting sides/);
    await db.query("update public.game_state set away_school_slug='carthage', home_school_slug='gilmer' where game_id=$1", [target]);
    await db.query("insert into public.score_submissions values ($1)", [target]);
    await db.query("insert into public.internal_score_submissions values ($1)", [target]);
    const scoringActivity = async () => ({
      states: (await db.query("select * from public.game_state order by game_id")).rows,
      publicSubmissions: (await db.query("select * from public.score_submissions order by game_id")).rows,
      internalSubmissions: (await db.query("select * from public.internal_score_submissions order by game_id")).rows,
    });
    const activity = await scoringActivity();
    await db.exec(remaining);
    const registered = await identities();
    assert.equal(registered.length, 24);
    for (const identity of original) {
      assert.deepEqual(registered.find(r => r.game_id === identity.game_id), identity);
    }
    for (const row of finals) {
      const game = catalog.find(g => g.id === row.gameId)!;
      assert.deepEqual(registered.find(r => r.game_id === row.gameId), {
        game_id: game.id, away_school_slug: game.awaySchoolSlug, home_school_slug: game.homeSchoolSlug,
      });
    }
    await db.exec(remaining);
    assert.deepEqual(await identities(), registered);
    assert.deepEqual(await scoringActivity(), activity);
  } finally {
    await db.close();
  }
});

// December 3: UIL quarterfinal directory and provider-confirmed destinations.
test("verified quarterfinal additions retain each provider, media type and destination", () => {
  const expected = [
  [
    "2026-regional-final-3a-d1-i-1",
    "stream",
    "NFHS Network (Subscription)",
    "https://www.nfhsnetwork.com/events/uil/gam8512ef380a"
  ],
  [
    "2026-regional-final-3a-d2-i-1",
    "stream",
    "NFHS Network (Subscription)",
    "https://www.nfhsnetwork.com/events/uil/gamce35540bf7"
  ],
  [
    "2026-regional-final-2a-d1-i-1",
    "stream",
    "Panhandle Panther News (School YouTube)",
    "https://youtube.com/@panhandlepanthernews"
  ],
  [
    "2026-regional-final-2a-d1-iv-1",
    "stream",
    "Dave Campbell’s Texas Football (Free)",
    "https://www.youtube.com/@DaveCampbells"
  ],
  [
    "2026-regional-final-3a-d1-ii-1",
    "stream",
    "NFHS Network (Subscription)",
    "https://get.nfhsnetwork.com/events/uil/gam9b74ba9175"
  ],
  [
    "2026-regional-final-3a-d1-iv-1",
    "stream",
    "Yoakum ISD Bulldog Network (School YouTube)",
    "https://www.youtube.com/@yoakumisd-bulldognetwork"
  ],
  [
    "2026-regional-final-3a-d1-iv-1",
    "stream",
    "NFHS Network (Subscription)",
    "https://www.nfhsnetwork.com/events/uil/gam7d7414f4be"
  ],
  [
    "2026-regional-final-3a-d2-ii-1",
    "stream",
    "NFHS Network (Subscription)",
    "https://www.nfhsnetwork.com/events/uil/gamc5f3dc799f"
  ],
  [
    "2026-regional-final-3a-d2-iii-1",
    "stream",
    "Jefferson ISD (School YouTube)",
    "https://www.youtube.com/@BulldogsTV"
  ],
  [
    "2026-regional-final-3a-d2-iii-1",
    "radio",
    "SETXsports (Free Audio)",
    "https://www.setxsports.com/?broadcast=jefferson-newton"
  ],
  [
    "2026-regional-final-3a-d2-iv-1",
    "stream",
    "NFHS Network (Subscription)",
    "https://www.nfhsnetwork.com/events/uil/gam2d6af2258f"
  ],
  [
    "2026-regional-final-4a-d1-i-1",
    "stream",
    "NFHS Network Decatur Broadcast (Subscription)",
    "https://www.nfhsnetwork.com/events/uil/gam7a0cd80206"
  ],
  [
    "2026-regional-final-4a-d1-ii-1",
    "stream",
    "NFHS Network (Subscription)",
    "https://get.nfhsnetwork.com/events/uil/gam49c0c86e0e"
  ],
  [
    "2026-regional-final-4a-d2-iii-1",
    "stream",
    "NFHS Network (Subscription)",
    "https://www.nfhsnetwork.com/events/uil/gamde5995dd61"
  ],
  [
    "2026-regional-final-4a-d2-iv-1",
    "stream",
    "NFHS Network (Subscription)",
    "https://www.nfhsnetwork.com/events/uil/gamc55bc0e37f"
  ],
  [
    "2026-regional-final-4a-d2-iv-1",
    "stream",
    "NFHS Network Robinson Broadcast (Subscription)",
    "https://www.nfhsnetwork.com/events/uil/game4badfade4"
  ]
] as const;
  for (const [id, type, label, url] of expected) {
    const game = catalog.find(entry => entry.id === id);
    assert.ok(game, id);
    assert.equal(game.mediaLinks?.filter(link => link.url === url).length, 1, id);
    assert.ok(game.mediaLinks?.some(link => link.type === type && link.label === label && link.url === url), id);
  }
});

// UIL quarterfinal directory, Dec. 3; both feeds must remain accessible.
test("Lorena–Columbus preserves the existing stream and adds the UIL-listed alternate", () => {
  const game = catalog.find(entry => entry.id === "2026-regional-final-3a-d1-iii-1")!;
  assert.ok(game.mediaLinks?.some(link => link.type === "stream" && link.url === "https://get.nfhsnetwork.com/events/lorena-high-school-lorena-tx/gam052441e58e"));
  assert.equal(game.mediaLinks?.filter(link => link.url === "https://www.nfhsnetwork.com/events/uil/gam7f30f9e0b2").length, 1);
  assert.ok(game.mediaLinks?.some(link => link.type === "stream" && link.label === "NFHS Network / Dave Campbell’s (Subscription)" && link.url === "https://www.nfhsnetwork.com/events/uil/gam7f30f9e0b2"));
});

// NFHS affiliate event, Dec. 3: same date, kickoff and neutral-site city.
test("Windthorst–Santo retains the existing stream and adds the verified alternate", () => {
  const game = catalog.find(entry => entry.id === "2026-regional-final-2a-d2-ii-1")!;
  assert.ok(game.mediaLinks?.some(link => link.type === "stream" && link.url === "https://www.nfhsnetwork.com/events/windthorst-windthorst-tx/gamd677ac6f38"));
  assert.equal(game.mediaLinks?.filter(link => link.url === "https://www.nfhsnetwork.com/events/dave-campbells-texas-sports/gamca73d102fd").length, 1);
  assert.ok(game.mediaLinks?.some(link => link.type === "stream" && link.label === "NFHS Network / Dave Campbell’s (Subscription)" && link.url === "https://www.nfhsnetwork.com/events/dave-campbells-texas-sports/gamca73d102fd"));
});

// Both provider events match Dec. 4, 7 p.m. CST, Victoria, TX.
test("Bremond–La Villa retains both distinct NFHS subscription events", () => {
  const game = catalog.find(entry => entry.id === "2026-regional-final-2a-d2-iv-1")!;
  for (const url of ["https://www.nfhsnetwork.com/events/uil/gam634f0a155f", "https://www.nfhsnetwork.com/events/uil/gambf1015e79f"]) {
    assert.equal(game.mediaLinks?.filter(link => link.type === "stream" && link.label === "NFHS Network (Subscription)" && link.url === url).length, 1);
  }
});

// Dec. 4: NFHS named San Augustine broadcast matches teams, kickoff and venue city.
test("Carlisle–San Augustine preserves the original stream and adds the verified alternate", () => {
  const game = catalog.find(entry => entry.id === "2026-regional-final-2a-d1-iii-1")!;
  assert.ok(game.mediaLinks?.some(link => link.type === "stream" && link.url === "https://www.nfhsnetwork.com/events/san-augustine-high-school-san-augustine-tx/gam13b9d853c8"));
  assert.equal(game.mediaLinks?.filter(link => link.url === "https://get.nfhsnetwork.com/events/uil/gam2d0d9dbb65").length, 1);
  assert.ok(game.mediaLinks?.some(link => link.type === "stream" && link.label === "NFHS Network San Augustine Broadcast (Subscription)" && link.url === "https://get.nfhsnetwork.com/events/uil/gam2d0d9dbb65"));
});
