import assert from "node:assert/strict";
import test from "node:test";
import {
  weekDateLabel,
  parseWeeklyParams,
  selectWeeklyGames,
  weeklyUrl,
  safeGamesReturn,
  scoresDestination,
  weeklyStatusValue,
  weeklyStatusLabel,
  applyWeeklyStatus,
  type WeeklyGame,
} from "./unified-games";
const now = new Date("2026-10-03T18:00:00Z");
function game(
  id: string,
  week = 6,
  extra: Partial<WeeklyGame> = {},
): WeeklyGame {
  return {
    id,
    week,
    season: 2026,
    gameType: "regular",
    status: "upcoming",
    districtGame: true,
    kickoff:
      week === 6 ? "2026-10-02T19:00:00-05:00" : "2026-10-09T19:00:00-05:00",
    homeTeam: "Hawley",
    awayTeam: "De Leon",
    homeSchoolSlug: "hawley",
    awaySchoolSlug: "de-leon",
    classification: "2A Division I",
    searchText: "de leon hawley bearcats test stadium test city week " + week,
    locationInfo: {
      locationQuality: "verified",
      locationSource: "home_venue",
      venueName: "Test",
      city: "Test",
      latitude: 32,
      longitude: -99,
    },
    ...extra,
  };
}
const games = [
  game("pending"),
  game("live", 6, {
    status: "live",
    scoreVerifiedAt: now.toISOString(), publicScoreVerified: true,
    homeScore: 0,
    awayScore: 0,
  }),
  game("final", 5, { status: "final", kickoff: "2026-09-25T19:00:00-05:00" }),
  game("next", 7),
];
test("Central current week wins over next upcoming; scores intent prefers verified live", () => {
  assert.equal(parseWeeklyParams({}, games, now).week, "6");
  assert.equal(parseWeeklyParams({ intent: "scores" }, games, now).week, "6");
  assert.equal(
    parseWeeklyParams(
      { intent: "scores" },
      games.filter((g) => g.id !== "live"),
      now,
    ).week,
    "5",
  );
});
test("explicit empty week stays selected; legacy search/result/current context is seasonwide", () => {
  assert.equal(
    parseWeeklyParams({ week: "11", filter: "completed" }, games, now).week,
    "11",
  );
  assert.equal(parseWeeklyParams({ q: "hawley" }, games, now).week, "all");
  const p = parseWeeklyParams({ status: "final" }, games, now);
  assert.equal(p.week, "all");
  assert.equal(p.verified, true);
  assert.equal(p.filter, "completed");
  assert.equal(
    parseWeeklyParams({ status: "upcoming" }, games, now).current,
    true,
  );
  assert.equal(
    parseWeeklyParams({ status: "district" }, games, now).district,
    true,
  );
});
test("strict LIVE excludes inferred kickoff and preserves 0-0; completed includes cancelled, verified-only excludes it", () => {
  const slate = [
    ...games,
    game("inferred", 6, { status: "live" }),
    game("cancelled", 6, { status: "cancelled" }),
  ];
  const p = parseWeeklyParams({ week: "all", filter: "live" }, slate, now);
  assert.deepEqual(
    selectWeeklyGames(slate, p, new Set(), now).map((r) => r.game.id),
    ["live"],
  );
  const c = { ...p, filter: "completed" as const };
  assert.deepEqual(
    selectWeeklyGames(slate, c, new Set(), now)
      .map((r) => r.game.id)
      .sort(),
    ["cancelled", "final"],
  );
  assert.deepEqual(
    selectWeeklyGames(slate, { ...c, verified: true }, new Set(), now).map(
      (r) => r.game.id,
    ),
    ["final"],
  );
});
test("combined filters intersect and canonical games dedupe even when both schools followed", () => {
  const p = parseWeeklyParams(
    {
      week: "all",
      q: "bearcats",
      following: "1",
      classification: "2A Division I",
      district: "1",
    },
    games,
    now,
  );
  assert.equal(
    selectWeeklyGames(
      [...games, games[0]],
      p,
      new Set(["hawley", "de-leon"]),
      now,
    ).length,
    4,
  );
  assert.equal(
    selectWeeklyGames(
      games,
      { ...p, classification: "6A" },
      new Set(["hawley"]),
      now,
    ).length,
    0,
  );
});
test("Nearby is distance-first, never pulls followed out-of-radius games; completed discoverable", () => {
  const near = game("near", 7, {
    homeSchoolSlug: "other",
    awaySchoolSlug: "other",
    locationInfo: {
      locationQuality: "verified",
      locationSource: "home_venue",
      venueName: "Test",
      city: "Test",
      latitude: 32,
      longitude: -99.01,
    },
  });
  const far = game("far", 7, {
    locationInfo: {
      locationQuality: "verified",
      locationSource: "home_venue",
      venueName: "Test",
      city: "Test",
      latitude: 32,
      longitude: -100,
    },
  });
  const p = parseWeeklyParams({ week: "7", mode: "nearby" }, [near, far], now);
  assert.deepEqual(
    selectWeeklyGames([far, near], p, new Set(["hawley"]), now, {
      latitude: 32,
      longitude: -99,
    }).map((r) => r.game.id),
    ["near"],
  );
  assert.equal(selectWeeklyGames([near], p, new Set(), now, null).length, 0);
});
test("links round-trip public context and discard coordinates, unknown identifiers, and open redirects", () => {
  const p = parseWeeklyParams(
    {
      week: "7",
      q: "Hawley",
      filter: "live",
      district: "1",
      radius: "25",
      mode: "nearby",
    },
    games,
    now,
  );
  assert.deepEqual(
    parseWeeklyParams(
      Object.fromEntries(new URLSearchParams(weeklyUrl(p).split("?")[1])),
      games,
      now,
    ),
    p,
  );
  assert.equal(safeGamesReturn("https://evil.example"), " /games".trim());
  assert.equal(safeGamesReturn("//evil.example/games?week=7"), "/games");
  assert.equal(
    safeGamesReturn("/games?week=7&latitude=32&user_id=private"),
    "/games?week=7",
  );
  assert.equal(
    scoresDestination({
      week: "7",
      q: "Hawley",
      latitude: "32",
      team: "unsupported",
    }),
    "/games?week=7&q=Hawley&intent=scores",
  );
});

test("scores links preserve existing valid campaign tokens without private or arbitrary context", () => {
  assert.equal(
    scoresDestination({
      utm_source: "Facebook",
      utm_campaign: "week_7",
      user_id: "secret",
    }),
    "/games?utm_source=facebook&utm_campaign=week_7&intent=scores",
  );
  assert.equal(
    scoresDestination({
      utm_source: "member@example.invalid",
      utm_campaign: "invalid text",
    }),
    "/games?intent=scores",
  );
});

test("both aliases preserve collection and safe Game Center return context", () => {
  const p = parseWeeklyParams({week: "7", intent: "scores"}, [], new Date("2026-10-03"));
  assert.match(weeklyUrl(p, {}, "/scoreboard"), /^\/scoreboard\?/);
  assert.equal(safeGamesReturn("/scoreboard?week=7&latitude=32"), "/scoreboard?week=7");
});

test("week date label collapses equal Central dates while retaining distinct ranges", () => {
  assert.equal(weekDateLabel([game("a"), game("b",6,{kickoff:"2026-10-03T01:00:00Z"})], "2026", "6"), "Oct 2");
  assert.equal(weekDateLabel([game("a"),game("b",6,{kickoff:"2026-10-03T19:00:00-05:00"})],"2026","6"), "Oct 2 – Oct 3");
});

const rawLegacyScopes = [
  { result: "verified" },
  { state: "current" },
  { result: "verified", state: "current" },
  { status: "final" },
  { status: "upcoming" },
  { status: "district" },
  { view: "current", status: "final" },
  { view: "completed", result: "verified" },
] as const;
test("legacy status selection and URL round trips preserve exact intersections on both aliases", () => {
  const slate = [game("future", 7), game("unresolved"),
    game("postponed", 7, { status: "postponed" }),
    game("cancelled", 7, { status: "cancelled" }),
    game("verified", 7, { status: "final" }),
    game("exceptional", 7, { status: "final", resultType: "forfeit" })];
  const ids = (p: ReturnType<typeof parseWeeklyParams>) => selectWeeklyGames(slate, p, new Set(), now).map(r => r.game.id).sort();
  const verified = parseWeeklyParams({ week: "all", result: "verified" }, slate, now);
  const current = parseWeeklyParams({ week: "all", state: "current" }, slate, now);
  assert.deepEqual(ids(verified), ["exceptional", "verified"]);
  assert.deepEqual(ids(current), ["future", "postponed", "unresolved"]);
  assert.notDeepEqual(ids(current), ids({ ...current, ...applyWeeklyStatus(current, "upcoming") }));
  assert.notDeepEqual(ids(verified), ids({ ...verified, ...applyWeeklyStatus(verified, "completed") }));
  assert.deepEqual(ids({ ...verified, current: true }), []);
  assert.equal(weeklyStatusLabel({ ...verified, current: true }), "verified finals only + current and unresolved games");
  for (const raw of rawLegacyScopes) for (const route of ["/games", "/scoreboard"] as const) {
    const p = parseWeeklyParams({ season: "2026", week: "all", ...raw }, slate, now);
    assert.match(weeklyStatusValue(p), /^legacy-/);
    // Applying another refinement with the legacy option unchanged must not broaden it.
    assert.deepEqual(applyWeeklyStatus(p, weeklyStatusValue(p)), { filter: p.filter, current: p.current, verified: p.verified });
    const url = weeklyUrl(p, { week: "7", q: "hawley", radius: 100 }, route);
    const roundTrip = parseWeeklyParams(Object.fromEntries(new URL(url, "https://varsityvue.com").searchParams), slate, now);
    assert.deepEqual(roundTrip, { ...p, week: "7", q: "hawley", radius: 100 });
    assert.equal(safeGamesReturn(url), url);
    assert.deepEqual(ids(roundTrip), ids({ ...p, week: "7", q: "hawley", radius: 100 }));
  }
});
test("explicit modern status wins over all contradictory legacy forms without losing refinements", () => {
  const refinements = { season: "2026", week: "7", q: "Hawley", classification: "2A Division I", district: "1", following: "1", mode: "nearby", radius: "100", intent: "scores" };
  for (const raw of rawLegacyScopes) for (const filter of ["all", "live", "upcoming", "completed"] as const) {
    const ordinary = parseWeeklyParams({ ...refinements, filter }, games, now);
    assert.deepEqual(parseWeeklyParams({ ...refinements, ...raw, filter }, games, now), ordinary);
    const old = parseWeeklyParams({ ...refinements, ...raw }, games, now);
    assert.deepEqual({ ...old, ...applyWeeklyStatus(old, filter) }, ordinary);
    for (const route of ["/games", "/scoreboard"] as const) {
      const url = weeklyUrl(old, { filter }, route);
      assert.equal(new URL(url, "https://varsityvue.com").searchParams.has("state"), false);
      assert.equal(new URL(url, "https://varsityvue.com").searchParams.has("result"), false);
      assert.deepEqual(parseWeeklyParams(Object.fromEntries(new URL(url, "https://varsityvue.com").searchParams), games, now), ordinary);
    }
  }
});
test("canonical legacy base filters retain exact conjunctions; malformed status is not an explicit selection", () => {
  for (const filter of ["all", "live", "upcoming", "completed"] as const) for (const [current, verified] of [[true, false], [false, true], [true, true]]) {
    const p = { ...parseWeeklyParams({ week: "all" }, games, now), filter, current, verified };
    const raw = Object.fromEntries(new URL(weeklyUrl(p), "https://varsityvue.com").searchParams);
    assert.deepEqual(parseWeeklyParams(raw, games, now), p);
    // Native Filters excludes hidden state/result keys; the selection carries
    // the exact legacy conjunction until a modern status is chosen.
    delete raw.state; delete raw.result;
    assert.deepEqual(parseWeeklyParams(raw, games, now), p);
  }
  const malformed = parseWeeklyParams({ filter: "not-a-status", state: "current", result: "verified" }, games, now);
  assert.equal(malformed.current, true); assert.equal(malformed.verified, true);
  assert.equal(parseWeeklyParams({ view: "completed" }, games, now).verified, false);
});

test("scoreboard prefers a dated final over undated and malformed kickoffs", () => {
  const finals = [
    game("dated", 14, { status: "final", kickoff: "2026-11-27T19:00:00-06:00" }),
    game("undated", 12, { status: "final", kickoff: undefined }),
    game("invalid", 10, { status: "final", kickoff: "TBD" }),
  ];
  assert.equal(parseWeeklyParams({ intent: "scores" }, finals, now).week, "14");
  assert.equal(parseWeeklyParams({ intent: "scores" }, finals.slice(1), now).week, "12");
});

test("verified LIVE filters, ranking and share state change at the authoritative deadline", () => {
  const stamp = now.toISOString();
  const fresh = game("recent", 7, { status: "live", publicScoreVerified: true, scoreVerifiedAt: stamp, homeScore: 0, awayScore: 0 });
  const old = { ...fresh, id: "older", scoreVerifiedAt: new Date(+now - 7200000).toISOString() };
  const params = parseWeeklyParams({ week: "7", filter: "live" }, [old, fresh], now);
  for (const elapsed of [0, 3600000, 7199999, 7200000]) {
    const filtered = selectWeeklyGames([old, fresh], params, new Set(), new Date(+now + elapsed));
    assert.deepEqual(filtered.map(({game}) => game.id), elapsed < 7200000 ? ["recent"] : []);
  }
  assert.deepEqual(selectWeeklyGames([old, fresh], {...params, filter: "all"}, new Set(), now).map(r => r.game.id), ["recent", "older"]);
});

test("an inferred postseason results week links Upcoming to verified next-round schedules and preserves explicit weeks", () => {
  const slate = [
    game("quarter", 15, { gameType: "playoff", publicScoreVerified: true, status: "final", homeScore: 14, awayScore: 7, kickoff: "2026-12-04T19:00:00-06:00" }),
    game("semi", 16, { gameType: "playoff", kickoff: "2026-12-10T19:00:00-06:00" }),
  ];
  const sunday = new Date("2026-12-06T12:00:00-06:00");
  const inferred = parseWeeklyParams({ intent: "scores" }, slate, sunday);
  assert.equal(inferred.week, "15");
  assert.equal(applyWeeklyStatus(inferred, "upcoming").week, "16");
  assert.equal(parseWeeklyParams({ filter: "upcoming" }, slate, sunday).week, "16");
  const pinned = parseWeeklyParams({ week: "15" }, slate, sunday);
  assert.equal(applyWeeklyStatus(pinned, "upcoming").week, undefined);
});
