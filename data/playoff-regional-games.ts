import type { Game, MediaLink } from "@/types/platform";
import { playoffSchoolIdentities } from "./playoff-school-slugs";
import finals from "./playoff-regional-finals-2026.json";
import semifinals from "./playoff-regional-semifinals-2026.json";

import stateSemifinals from "./playoff-state-semifinals-2026.json";

import stateChampionships from "./playoff-state-championships-2026.json";

const schedules = [
  ...stateChampionships.map(row => ({ ...row, round: "State Championship" as const })),
  ...semifinals.map(row => ({ ...row, round: "Regional Semifinal" as const })),
  ...stateSemifinals.map(row => ({ ...row, round: "State Semifinal" as const })),
  ...finals.map(row => ({ ...row, round: "Regional Final" as const })),
];

export const regionalPlayoffGames: Game[] = schedules.map(row => {
  const [conference, flight] = row.division.split("-");
  const division = conference + (flight === "D1" ? " Division I" : " Division II");
  const regions = "regions" in row ? row.regions : [row.region, row.region];
  const name = (slug: string) => {
    const index = row.bracketOrderSchoolSlugs.indexOf(slug);
    const matches = playoffSchoolIdentities.filter(school => school.schoolSlug === slug &&
      school.division === division && school.region === "Region " + regions[index]);
    if (matches.length !== 1) throw new Error("Unknown or ambiguous bracket school: " + slug);
    return matches[0].bracketName;
  };
  // Public matchup displays list away first. Keep bracket order until UIL sides are known.
  const [first, second] = row.bracketOrderSchoolSlugs;
  const awaySchoolSlug = row.awaySchoolSlug ?? first;
  const homeSchoolSlug = row.homeSchoolSlug ?? second;
  return {
    id: row.gameId,
    season: row.season,
    week: row.round === "State Championship" ? 17 : row.round === "State Semifinal" ? 16 : row.round === "Regional Final" ? 15 : 14,
    gameType: "playoff",
    playoff: { round: row.round, division: conference === "1A" ? division.replace("1A", "1A Six-Man") : division, region: "region" in row ? row.region : undefined },
    homeTeam: name(homeSchoolSlug),
    awayTeam: name(awaySchoolSlug),
    homeSchoolSlug,
    awaySchoolSlug,
    designatedSidesConfirmed: row.homeAwayConfirmed,
    isNeutralSite: row.neutralSite,
    // The catalog supports a civil date without an instant. Its formatters show Time TBD.
    kickoff: row.kickoff ?? row.date,
    venue: [row.venue, row.city, row.state].join(", "),
    venueAddress: "venueAddress" in row ? row.venueAddress : undefined,
    mediaLinks: [
      ...row.broadcastLinks.map((link): MediaLink => ({
        type: "type" in link && link.type === "radio" ? "radio" : "stream",
        label: link.provider,
        url: link.url,
      })),
      ...("ticketLinks" in row ? row.ticketLinks.map(link => ({ ...link, type: "tickets" as const })) : row.ticketUrl ? [{ type: "tickets" as const, label: "Tickets", url: row.ticketUrl }] : []),
    ],
    districtGame: false,
    status: "upcoming",
    sourceStatus: "verified",
    sourceLabel: [row.primarySource, row.secondarySource].filter(Boolean).join(" · "),
  };
});
