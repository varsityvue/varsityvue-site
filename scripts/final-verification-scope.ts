// Print an enrollment manifest for database-operator review. No database or network access.
import {getGames} from "../lib/games";
const season=Number(process.argv[2]);
const schools=process.argv.slice(3);
if (!Number.isInteger(season) || !schools.length || schools.some(s=>!/^[-a-z0-9]+$/.test(s))) {
  throw new Error("Usage: node --import tsx scripts/final-verification-scope.ts SEASON SCHOOL_SLUG [...]");
}
const games=getGames().filter(g=>g.season===season && g.sourceStatus!=="mock" && ["regular","district","playoff"].includes(g.gameType??"")
  && ["scheduled","upcoming","live"].includes(g.status) && g.kickoff?.includes("T") &&
  (schools.includes(g.awaySchoolSlug??"") || schools.includes(g.homeSchoolSlug??"")));
const quote=(s:string)=>"'"+s.replaceAll("'","''")+"'";
for (const g of games) {
  if (!g.awaySchoolSlug || !g.homeSchoolSlug || !g.kickoff) continue;
  console.log(`insert into private.final_fixture(game_id,season,kickoff,away,home) values(${[g.id,String(season),g.kickoff,g.awaySchoolSlug,g.homeSchoolSlug].map(quote).join(",")}) on conflict(game_id) do nothing;`);
}
