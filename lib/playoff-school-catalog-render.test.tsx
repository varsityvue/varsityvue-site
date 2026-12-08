import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import SchoolBadge from "../components/SchoolBadge";
import SchoolSeasonOverview from "../components/SchoolSeasonOverview";
import { getStandingForSchoolFromGames } from "./standings";
import SchoolGameNight from "../components/SchoolGameNight";
import { playoffSchoolAdditions } from "../data/playoff-school-additions";

test("every added school renders its badge and an honest empty schedule state", () => {
  for (const school of playoffSchoolAdditions) {
    const badge = renderToStaticMarkup(<SchoolBadge school={school} />);
    assert.ok(badge.length > 0, school.slug);
    assert.doesNotMatch(badge, /undefined|NaN/, school.slug);
    const html = renderToStaticMarkup(<SchoolGameNight school={school} focus={{ featured: undefined, next: undefined }} />);
    assert.match(html, /No game is currently listed/, school.slug);
    assert.ok(html.includes(`/schools/${school.slug}/schedule`), school.slug);
    assert.doesNotMatch(html, /FINAL · verified|>0-0</, school.slug);
  }
});


test("season overview renders unknown records as a dash while preserving explicitly known zero records", () => {
  const school = playoffSchoolAdditions.find((item) => item.slug === "panhandle")!;
  const props = { theme: school.colors, recentResults: [] as ("W" | "L" | "T")[], pointsFor: 0, pointsAgainst: 0, hasScoringData: false };
  const unknown = renderToStaticMarkup(<SchoolSeasonOverview {...props} standing={getStandingForSchoolFromGames(school.slug, [])} />);
  assert.match(unknown, /Season Overview/);
  assert.doesNotMatch(unknown, />0-0</);
  assert.equal((unknown.match(/>—</g) ?? []).length, 4);
  const known = renderToStaticMarkup(<SchoolSeasonOverview {...props} standing={{ overallRecordKnown: true, overallWins: 0, overallLosses: 0 }} />);
  assert.match(known, />0-0</);
});

import TeamPlayoffPath from "../components/TeamPlayoffPath";
import { statewideDivisions } from "../data/statewide-playoff-brackets";
import type { Game } from "../types/platform";

test("personalized playoff path follows verified regional and state winners and hides unrelated results", () => {
  const division = statewideDivisions.find(d => d.id === "2A-D1")!;
  const games: Game[] = [];
  const rounds = ["Bi-District", "Area", "Regional Semifinal", "Regional Final"] as const;
  const champions: string[] = [];
  const add = (a: string, b: string, round: NonNullable<Game["playoff"]>["round"], region?: string, verified = true) => {
    const game = { id: `fixture-${games.length}`, season: 2026, gameType: "playoff", homeTeam: a, awayTeam: b, status: verified ? "final" : "upcoming", publicScoreVerified: verified, homeScore: verified ? 28 : undefined, awayScore: verified ? 7 : undefined, districtGame: false, playoff: { round, division: "2A D1", region }, kickoff: "2026-12-10T19:00:00-06:00", venue: "Fixture Stadium" } as Game;
    games.push(game);
    return game;
  };
  division.regions.forEach((field, index) => {
    assert.ok(field);
    let pairs = field.map(([a,b]) => [a,b]);
    for (const round of rounds) {
      const winners = pairs.map(([a,b]) => { add(a,b,round,["I","II","III","IV"][index]); return a; });
      if (winners.length === 1) { champions.push(winners[0]); break; }
      pairs = Array.from({length: winners.length / 2}, (_, i) => [winners[i*2], winners[i*2+1]]);
    }
  });
  const semi = add(champions[0],champions[1],"State Semifinal",undefined,false);
  const html = () => renderToStaticMarkup(<TeamPlayoffPath games={games} selectedSchool={`2A-D1|0|${champions[0]}`} asOf="2026-12-08T12:00:00Z" />);
  assert.match(html(), /State Semifinals/);
  assert.match(html(), /State Championship/);
  assert.ok(html().includes(`/games/${semi.id}`));
  assert.match(html(), /Confirmed matchup/);
  const eliminated = renderToStaticMarkup(<TeamPlayoffPath games={games} selectedSchool={`2A-D1|0|${division.regions[0]![0][1]}`} asOf="2026-12-08T12:00:00Z" />);
  assert.match(eliminated, /Not reached/);
  assert.doesNotMatch(eliminated, /Not reached · FINAL/);
  assert.ok(!eliminated.includes(`/games/${semi.id}`));
  Object.assign(semi, {status:"final",publicScoreVerified:true,homeScore:28,awayScore:7});
  add(champions[2],champions[3],"State Semifinal");
  const final = add(champions[0],champions[2],"State Championship");
  assert.ok(html().includes(`/games/${final.id}`));
  assert.match(html(), /Champion · FINAL/);
  final.publicScoreVerified = false;
  assert.doesNotMatch(html(), /Champion · FINAL/);
});
