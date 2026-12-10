import assert from "node:assert/strict";
import test from "node:test";

import { getGames, filterUpcomingGamesForSchool } from "@/lib/games";
import { getGameOfTheWeek } from "@/lib/scoreboard";
import { gamePreviews, getGamePreview } from "@/data/game-previews";

test("Week 5 has exactly one Game of the Week", () => {
  const weekFiveGames = getGames().filter((game) => game.season === 2026 && game.week === 5);
  const gamesOfTheWeek = weekFiveGames.filter(
    (game) => game.specialEvent?.toLowerCase() === "game of the week",
  );

  assert.deepEqual(
    gamesOfTheWeek.map((game) => game.id),
    ["jacksboro-at-cisco-2026-week-5"],
  );

  const game = gamesOfTheWeek[0];
  assert.equal(game.awayTeam, "Jacksboro");
  assert.equal(game.homeTeam, "Cisco");
  assert.equal(game.kickoff, "2026-09-25T19:00:00-05:00");
  assert.equal(game.venue, "Chesley Field");
});

test("Tolar at Comanche remains a normal Week 5 matchup", () => {
  const game = getGames().find((candidate) => candidate.id === "tolar-at-comanche-2026-week-5");

  assert.ok(game);
  assert.equal(game.featured, undefined);
  assert.equal(game.specialEvent, undefined);
  assert.equal(game.gameType, "regular");
  assert.ok(["upcoming", "live", "scheduled"].includes(game.status));
});

test("every designated Game of the Week has a short, written pregame matchup summary", () => {
  const featuredGames = getGames().filter(
    (game) => game.specialEvent?.toLowerCase() === "game of the week",
  );
  assert.ok(featuredGames.length > 0);

  for (const game of featuredGames) {
    const writtenPreview = gamePreviews.find((entry) => entry.gameId === game.id);
    const displayedPreview = getGamePreview(game.id);
    assert.ok(writtenPreview, `${game.id} needs a verified editorial Game Center preview`);
    assert.ok(displayedPreview, `${game.id} must show its Game Center preview`);
    assert.equal(displayedPreview.excerpt, writtenPreview.excerpt);
    assert.ok(writtenPreview.excerpt.length >= 60 && writtenPreview.excerpt.length <= 350, `${game.id} needs a concise summary`);
    assert.equal(writtenPreview.paragraphs.length, 0, `${game.id} should link to the full article instead of duplicating it`);
    assert.doesNotMatch(writtenPreview.excerpt, /VarsityVue is tracking this/i);
  }

  const homepageGame = getGameOfTheWeek();
  if (homepageGame?.specialEvent?.toLowerCase() === "game of the week") {
    assert.ok(getGamePreview(homepageGame.id));
  }
});

test("published scheduled Area games remain discoverable as upcoming on both school hubs",()=>{
 const now=new Date("2026-11-15T12:00:00Z");
 const areas=getGames().filter(g=>g.playoff?.round==="Area"&&g.kickoff&&new Date(g.kickoff)>now);
 assert.ok(areas.some(g=>g.id==="2026-area-3a-d2-ii-1"));
 for(const game of areas)for(const slug of [game.homeSchoolSlug!,game.awaySchoolSlug!]){
  assert.ok(filterUpcomingGamesForSchool(getGames(),slug,now).some(g=>g.id===game.id),`${slug}|${game.id}`);
 }
 const future=areas.find(g=>g.id==="2026-area-3a-d2-ii-1")!;
 for(const status of ["final","cancelled","postponed"] as const)assert.equal(filterUpcomingGamesForSchool([{...future,status}],future.homeSchoolSlug!,now).length,0);
 assert.equal(filterUpcomingGamesForSchool([{...future,kickoff:"2026-11-14T19:00:00-06:00"}],future.homeSchoolSlug!,now).length,0);
 assert.equal(filterUpcomingGamesForSchool([{...future,gameType:"bye"}],future.homeSchoolSlug!,now).length,0);
});

test("Muenster’s complete 2026 regular season has nine wins and five district wins", () => {
  const games = getGames().filter(game => game.season === 2026 &&
    [game.homeSchoolSlug, game.awaySchoolSlug].includes("muenster") &&
    ["regular", "district"].includes(game.gameType)).sort((a, b) => a.week! - b.week!);
  const results = games.map(game => {
    const home = game.homeSchoolSlug === "muenster";
    assert.equal(game.status, "final");
    return [home ? game.awaySchoolSlug : game.homeSchoolSlug, home ? game.homeScore : game.awayScore, home ? game.awayScore : game.homeScore];
  });
  assert.deepEqual(results, [
    ["lindsay", 55, 0], ["holliday", 54, 21], ["windthorst", 33, 28],
    ["collinsville", 47, 50], ["fort-worth-christian", 38, 21], ["tioga", 53, 48],
    ["alvord", 56, 7], ["nocona", 56, 31], ["chico", 66, 14], ["olney", 76, 0],
  ]);
  assert.deepEqual(games.filter(game => game.districtGame).map(game => game.week), [7, 8, 9, 10, 11]);
});
