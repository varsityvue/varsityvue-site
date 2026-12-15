// Editorial snapshot through the semifinal, independent of team leaderboards and live scores.
const jadenScott = {
  season: 2026,
  school: "bremond",
  anchor: "jaden-scott-2026",
  name: "Jaden Scott",
  number: 5,
  classYear: 2028,
  positions: "WR / RB / OLB",
  measurements: "6′2″ · 195 lb",
  through: "15 games through the state semifinal",
  rushing: { yards: 1866, touchdowns: 39 },
  receiving: { yards: 404, touchdowns: 5 },
  interceptionTDs: 1,
  kickoffTDs: 1,
  recap:
    "Scott ran for three touchdowns and caught another in Bremond’s 35–10 state semifinal win over Collinsville. He finished with 92 yards rushing and 43 receiving.",
  hudl: "https://www.hudl.com/profile/23198732/Jaden-Scott",
  instagram: "the_jadenscott",
  stats:
    "https://www.maxpreps.com/tx/bremond/bremond-tigers/athletes/jaden-scott/football/stats/?careerid=2o85qegpla4m6",
  photos: [
    {
      src: "/images/athletes/jaden-scott-action.jpg",
      label: "Game action",
      alt: "Jaden Scott in Bremond’s red No. 5 jersey on the field.",
      position: "50% 63%",
      scale: 1,
    },
    {
      src: "/images/athletes/jaden-scott-celebration.jpg",
      label: "Celebration",
      alt: "A teammate lifts Scott as he spreads his arms in celebration.",
      position: "50% 5%",
      scale: 1.1,
    },
    {
      src: "/images/athletes/jaden-scott-trophy.jpg",
      label: "Trophy",
      alt: "Scott, at left in white, poses with two teammates and a football trophy.",
      position: "50% 34%",
      scale: 1,
    },
  ],
};

// Sum the four scoring categories in the MaxPreps touchdown breakdown.
// The aggregate field disagrees with the category totals for this checkpoint.
export const athleteSpotlights = [jadenScott].map((athlete) => {
  const { rushing, receiving, interceptionTDs, kickoffTDs } = athlete;
  const id = `${athlete.school}-${athlete.anchor}`;
  return {
    ...athlete,
    id,
    shareUrl: `https://varsityvue.com/spotlight/${id}`,
    totalTDs: rushing.touchdowns + receiving.touchdowns + interceptionTDs + kickoffTDs,
    scrimmageYards: rushing.yards + receiving.yards,
  };
});

export type Spotlight = (typeof athleteSpotlights)[number];

export function getFeaturedAthlete(schoolSlug: string, season: number) {
  return athleteSpotlights.find(a => a.school === schoolSlug && a.season === season) ?? null;
}

export function getSpotlight(id: string) {
  return athleteSpotlights.find(a => a.id === id) ?? null;
}
