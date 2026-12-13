import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import YourTeams from "@/components/YourTeams";
import { getSchoolBySlug } from "./schools";
import { HomePlayoffs } from "@/components/HomePlayoffs";
import { homeFootballSeason } from "./home-football-season";
import { getGames } from "./games";
import type { Game } from "@/types/platform";
import type { HomepageFeature } from "./homepage-feature";
import { statewideDivisions } from "@/data/statewide-playoff-brackets";

const sunday = new Date("2026-12-06T12:00:00-06:00");
const games = getGames(sunday);
const semifinals = games.filter(g => g.playoff?.round === "State Semifinal");
const regular = games.find(g => g.week === 11 && g.awaySchoolSlug === "de-leon" && g.homeSchoolSlug === "cisco")!;
const feature: HomepageFeature = {
  active: true, season: 2026, week: 11, game_id: regular.id, feature_type: "game_of_the_week",
  id: 1, headline: "De Leon at Cisco", description: "", eyebrow: "", cta_label: "", article_slug: null, destination_path: null, image_path: null,
};
const final = (g: Game): Game => ({ ...g, status: "final", publicScoreVerified: true, homeScore: 14, awayScore: 7 });
const regionalFinals = games.filter(g => g.playoff?.round === "Regional Final").map(final);

test("a preloaded postseason does not displace this week's editorial and a missing record is safe", () => {
  const friday = new Date("2026-11-06T12:00:00-06:00");
  assert.equal(homeFootballSeason(games, feature, friday).feature, feature);
  assert.equal(homeFootballSeason(games, null, friday).feature, null);
  assert.equal(homeFootballSeason(games, { ...feature, week: 10 }, friday).feature, null);
  assert.equal(homeFootballSeason([regular], feature, sunday).feature, null);
});

test("completed regional finals and semifinals keep the postseason destination between rounds", () => {
  for (const [slate, day, next] of [[regionalFinals, sunday, "State Semifinals"], [semifinals.map(final), new Date("2026-12-13T12:00:00Z"), "State Championships"]] as const) {
    const state = homeFootballSeason([...slate], feature, day);
    assert.equal(state.phase, "gap"); assert.equal(state.feature, null);
    assert.match(state.description, new RegExp(next)); assert.equal(state.games.length, 3);
    const html = renderToStaticMarkup(<HomePlayoffs state={state} scoresAvailable />);
    assert.match(html, /Recent playoff results/); assert.match(html, /href="\/playoffs"/);
    assert.doesNotMatch(html, /De Leon at Cisco/);
  }
});

test("one or twelve published semifinals provide the correct Game Centers, links and current round even during a score outage", () => {
  for (const count of [1, 12]) {
    const state = homeFootballSeason([...regionalFinals, ...semifinals.slice(0, count)], null, sunday, false);
    assert.equal(state.title, "State Semifinals"); assert.equal(state.games.length, count);
    const html = renderToStaticMarkup(<HomePlayoffs state={state} scoresAvailable={false} />);
    for (const { game } of state.games) assert.ok(html.includes('/games/' + game.id));
    assert.match(html, /temporarily unavailable/);
  }
});

test("verified live gets first placement and an overdue unverified score never establishes a champion", () => {
  const live = { ...semifinals[4], status: "live" as const, scoreVerifiedAt: "2026-12-10T19:00:00-06:00", publicScoreVerified: true, homeScore: 0, awayScore: 7 };
  const state = homeFootballSeason([...semifinals.filter(g => g.id !== live.id), live], null, new Date("2026-12-10T19:10:00-06:00"));
  assert.equal(state.games[0].game.id, live.id); assert.equal(state.games[0].presentation.showScore, true);
  const pending = homeFootballSeason([...semifinals.filter(g => g.id !== live.id), live], null, new Date("2026-12-10T20:00:00-06:00"));
  assert.equal(pending.games[0].game.id, live.id);
  assert.match(renderToStaticMarkup(<HomePlayoffs state={pending} scoresAvailable />), /LIVE · Update pending/);
  const stale = homeFootballSeason([...semifinals.filter(g => g.id !== live.id), live], null, new Date("2026-12-10T21:00:00-06:00"));
  assert.notEqual(stale.games[0].game.id, live.id);
  const staleGame = stale.games.find(entry => entry.game.id === live.id)!;
  assert.equal(staleGame.presentation.showScore, true);
  assert.match(renderToStaticMarkup(<HomePlayoffs state={stale} scoresAvailable />), /Awaiting score update/);
  const finals = [...statewideDivisions, { label: "1A Six-Man Division I" }, { label: "1A Six-Man Division II" }].map((d, i): Game => final({ ...semifinals[i], id: "champ-" + i, kickoff: "2026-12-18T18:00:00-06:00", playoff: { round: "State Championship", division: d.label } }));
  const end = new Date("2026-12-20T12:00:00Z");
  const complete = homeFootballSeason(finals, null, end);
  assert.equal(complete.phase, "complete");
  const html = renderToStaticMarkup(<HomePlayoffs state={complete} scoresAvailable />);
  assert.match(html, />2026 State Champions<\/h2>/);
  assert.match(html, /Champion · Muenster/);
  assert.match(html, /href="\/legacy"/);
  assert.notEqual(homeFootballSeason(finals.slice(1), null, end).phase, "complete");
  assert.notEqual(homeFootballSeason([...finals.slice(1), { ...finals[0], publicScoreVerified: false }], null, end).phase, "complete");
  assert.notEqual(homeFootballSeason(finals, null, end, false).phase, "complete");
});

test("Central season rollover expires previous features and playoff promotions", () => {
  assert.equal(homeFootballSeason(games, feature, new Date("2027-06-01T12:00:00Z")).phase, "offseason");
  const following = homeFootballSeason(games, feature, new Date("2027-09-01T12:00:00Z"));
  assert.equal(following.phase, "regular"); assert.equal(following.feature, null); assert.equal(following.season, 2027);
});

test("a followed semifinalist links to its neutral matchup without implying an away trip", () => {
  const school = getSchoolBySlug("stephenville")!;
  const game = semifinals.find(g => g.awaySchoolSlug === school.slug)!;
  const html = renderToStaticMarkup(<YourTeams teams={[{ school, game }]} />);
  assert.match(html, /vs\. Davenport/);
  assert.ok(html.includes("/games/" + game.id));
});
