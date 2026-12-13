import { muenster2026BackfillIds } from "@/data/historical-game-ids";
import { playoffScheduleAdditions } from "../data/playoff-schedule-additions-20261112";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { getSchoolBySlug, getSchools, getFeaturedSchools } from "./schools";
import { getStandingForSchoolFromGames } from "./standings";
import { formatOverallRecord, formatDistrictRecord } from "./school-record-presentation";
import { getGames } from "./games";
import { getBiDistrictReadiness } from "./bidistrict-readiness";
import { getTrackedDirectorySchools } from "./school-directory";
import { resolveBracketSchool } from "./playoff-school-catalog";
import { playoffSchoolAdditions } from "../data/playoff-school-additions";
import { playoffSchoolIdentities } from "../data/playoff-school-slugs";
import { playoffDistrictAdditions } from "../data/playoff-district-additions";
import { districts } from "../data/districts";

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const additionIds = new Set(playoffSchoolAdditions.map((school) => school.id));

test("catalog integration preserves every existing school and all game schedules/results", () => {
  const existing = getSchools().filter((school) => !additionIds.has(school.id));
  assert.equal(existing.length, 70);
  assert.equal(hash(existing), "a87103e8435e3b9f2daadbb84ca7ccb3176bcdb19d1e8bf32e2487d8be40ee56");
  const newIds = new Set(playoffScheduleAdditions.map(g => g.id));
  const games = getGames().filter(g => !newIds.has(g.id) && !muenster2026BackfillIds.has(g.id) && g.gameType!=="playoff").map(({id,season,gameType,homeSchoolSlug,awaySchoolSlug,homeTeam,awayTeam,kickoff,venue,homeScore,awayScore,publicScoreVerified,officialWinnerSchoolSlug,resultType,playoff}) => ({id,season,gameType,homeSchoolSlug,awaySchoolSlug,homeTeam,awayTeam,kickoff,venue,homeScore,awayScore,publicScoreVerified,officialWinnerSchoolSlug,resultType,playoff}));
  assert.equal(games.length, 289);
  assert.equal(hash(games), "28d3545cacc8468333c1da25189f8767cf8782240eef17433603e0c44e1857e2");
  assert.deepEqual(getFeaturedSchools().map((school) => school.slug), existing.filter((school) => school.status === "pilot").map((school) => school.slug));
});

test("planned schools have unique complete identities and valid district references", () => {
  assert.equal(playoffSchoolAdditions.length, 346);
  assert.equal(getSchools().length, 416);
  assert.equal(playoffDistrictAdditions.length, 89);
  assert.equal(districts.length, 100);
  for (const school of playoffSchoolAdditions) {
    assert.equal(getSchools().filter((item) => item.id === school.id || item.slug === school.slug).length, 1);
    assert.equal(getSchoolBySlug(school.slug)?.id, school.id);
    assert.equal(school.status, "planned");
    const district = districts.find((item) => item.id === school.districtId);
    assert.ok(district, school.slug);
    assert.deepEqual(school.classification, district.classification);
    assert.equal(school.uilRegion, district.uilRegion);
    assert.ok(school.mascot.trim() && school.abbreviation.trim());
    for (const value of Object.values(school.colors)) assert.match(value, /^#[0-9A-F]{6}$/);
  }
  assert.equal(getSchoolBySlug("houston-sterling")?.mascot, "Raiders");
});

test("qualified bracket resolution covers all 384 identities", () => {
  const slots = getBiDistrictReadiness([]);
  let matched = 0;
  for (const slot of slots) for (const name of slot.teams) {
    const school = resolveBracketSchool(name, slot.division, slot.region);
    assert.ok(school, `${slot.division}|${slot.region}|${name}`); matched += 1;
  }
  assert.equal(matched, 384);
  assert.equal(new Set(playoffSchoolIdentities.filter((item) => item.schoolSlug && !item.division.startsWith("1A ")).map((item) => item.schoolSlug)).size, 384);
});

test("Austin, Bowie, Liberty and existing-name variants cannot cross identity boundaries", () => {
  assert.equal(resolveBracketSchool("Austin", "4A-D1", "I")?.slug, "el-paso-austin");
  assert.equal(resolveBracketSchool("Austin", "4A-D1", "III")?.slug, "houston-austin");
  assert.equal(resolveBracketSchool("Bowie", "2A-D2", "III")?.slug, "simms-bowie");
  assert.equal(resolveBracketSchool("Bowie", "3A-D1", "I")?.slug, "bowie");
  assert.equal(resolveBracketSchool("Bowie", "4A-D2", "I")?.slug, "el-paso-bowie");
  assert.equal(resolveBracketSchool("Liberty", "4A-D2", "I")?.slug, "lubbock-cooper-liberty");
  assert.equal(resolveBracketSchool("Johnson City", "2A-D1", "II")?.slug, "johnson-city-lbj");
  assert.equal(resolveBracketSchool("West Plains", "4A-D1", "I")?.slug, "canyon-west-plains");
  assert.equal(resolveBracketSchool("Leon", "2A-D1", "IV")?.slug, "jewett-leon");
  assert.equal(resolveBracketSchool("Cooper", "2A-D1", "III")?.slug, "cooper");
  assert.equal(resolveBracketSchool("Plains", "2A-D2", "I")?.slug, "plains");
  assert.equal(resolveBracketSchool("Ford", "4A-D2", "II")?.slug, "quinlan-ford");
  assert.equal(resolveBracketSchool("Austin", "4A-D1", "IV"), undefined);
  assert.equal(resolveBracketSchool("Cooper", "5A-D2", "III"), undefined);
  assert.equal(resolveBracketSchool("Leon", "2A-D1", "II"), undefined);
  assert.equal(resolveBracketSchool("Austin", "4A-D1", ""), undefined);
});


test("catalog expansion does not turn untracked planned schools into directory coverage", () => {
  const catalog = getSchools();
  const directory = getTrackedDirectorySchools(catalog, getGames());
  const slugs = new Set(directory.map((school) => school.slug));
  for (const school of getFeaturedSchools()) assert.equal(slugs.has(school.slug), true);
  assert.equal(getTrackedDirectorySchools(catalog, []).some(s => s.slug === "panhandle"), false, "a metadata record alone is not coverage");
  assert.equal(slugs.has("panhandle"), true, "the reconciled first-round game establishes coverage");
  assert.equal(slugs.has("nocona"), true, "the existing Cisco–Nocona game establishes coverage");
  // The sixth completed division gives every current catalog school coverage.
  // Keep the metadata-only exclusion check independent of that growing catalog.
  const untracked = { ...catalog[0], id: "fixture-untracked", slug: "fixture-untracked", status: "planned" as const };
  assert.equal(getTrackedDirectorySchools([...catalog, untracked], getGames()).some(s => s.slug === untracked.slug), false);
});


test("new hubs and schedule summaries never infer zero records from an empty game feed", () => {
  for (const school of playoffSchoolAdditions) {
    const standing = getStandingForSchoolFromGames(school.slug, []);
    if (!standing?.overallRecordKnown) {
      assert.equal(formatOverallRecord(standing), "—", school.slug);
      assert.equal(formatDistrictRecord(standing), "—", school.slug);
    }
  }
  assert.equal(formatOverallRecord(undefined), "—");
  assert.equal(formatDistrictRecord(undefined), "—");
  assert.equal(formatOverallRecord({ overallRecordKnown: true, overallWins: 0, overallLosses: 0 }), "0-0", "an explicitly known zero record is retained");
});
