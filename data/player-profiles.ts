import { getPlayerId } from "@/lib/player-identity";

export type PlayerProfile = {
  playerId: string;
  season: number;
  schoolSlug: string;
  name: string;
  jerseyNumber?: string;
  grade?: "Freshman" | "Sophomore" | "Junior" | "Senior";
  positions?: string[];
  height?: string;
  weight?: number;
  hometown?: string;
  photoUrl?: string;
  bio?: string;
  verificationStatus: "verified";
};

// Add roster/bio details here only after they have been verified through a
// school, coach, official roster, or another source VarsityVue trusts.
// Statistical player records do not require a profile entry; this registry is
// reserved for verified non-statistical athlete information.

const DE_LEON_2026 = [
  ["0", "Keegan Bostic", "Junior", ["TE", "DL"]],
  ["1", "Lane Couch", "Junior", ["RB", "LB"]],
  ["2", "Bentley Lingle", "Junior", ["WR", "DB"]],
  ["3", "Trenton Zmeskal", "Senior", ["WR", "LB"]],
  ["4", "Andrew Campbell", "Senior", ["WR", "DB"]],
  ["5", "Bryce Burkeen", "Senior", ["WR", "DB"]],
  ["6", "Kayden Tobar", "Senior", ["WR", "LB"]],
  ["7", "Collin Mathews", "Junior", ["WR", "LB"]],
  ["8", "Beau Morris", "Junior", ["QB", "CB"]],
  ["9", "Jayden Lindley", "Senior", ["WR", "DB"]],
  ["10", "Samuel Martinez", "Junior", ["TE", "OLB"]],
  ["11", "Caden Morganstean", "Senior", ["WR", "DB"]],
  ["12", "Hud Price", "Senior", ["QB", "DB"]],
  ["14", "Alex Reyna", "Senior", ["TE", "DL"]],
  ["15", "Andrew Otwell", "Junior", ["WR", "DB"]],
  ["20", "Dominic Gonzales", "Junior", ["RB", "LB"]],
  ["21", "Ed Garcia", "Senior", ["RB", "LB"]],
  ["23", "Alex Silva", "Senior", ["WR", "CB"]],
  ["25", "Harley Pinckard", "Senior", ["WR", "DB"]],
  ["35", "AJ Stewart", "Junior", ["TE", "LB"]],
  ["50", "Ethan Tepetate", "Junior", ["OL", "DL"]],
  ["51", "Gage Heinz", "Senior", ["OL", "DL"]],
  ["52", "Eli Garza", "Senior", ["OL", "DL"]],
  ["53", "Hunter Hatch", "Sophomore", ["OL", "DL"]],
  ["54", "Jack Thompson", "Senior", ["OL", "DL"]],
  ["55", "Ben Leal", "Junior", ["OL", "DL"]],
  ["58", "Blayne Sides", "Senior", ["OL", "DL"]],
  ["62", "Silas Winegeart", "Senior", ["OL", "DL"]],
  ["65", "Juan Garcia", "Senior", ["OL", "DL"]],
  ["73", "Baylor Whiteley", "Senior", ["OL", "DL"]],
  ["78", "Hagen Hare", "Senior", ["OL", "DL"]],
] as const;

const deLeonProfiles: PlayerProfile[] = DE_LEON_2026.map(([jerseyNumber, name, grade, positions]) => ({
  playerId: getPlayerId("de-leon", name, 2026),
  season: 2026,
  schoolSlug: "de-leon",
  name,
  jerseyNumber,
  grade,
  positions: [...positions],
  verificationStatus: "verified",
}));

// 2026 participation and roles: school-team interviews, named game reports,
// and THSCA's senior list. Only include fields supported for this season.
// https://muensternews.com/issues/2026-09-25/pages/6/
// https://muensternews.com/issues/2026-11-27/pages/6/
// https://muensternews.com/issues/2026-12-04/pages/6/
// https://texashsfootball.com/muenster-hornets-2026-season-preview/
// https://www.kxii.com/2026/08/26/muenster-hornets-preview/
// https://www.thsca.com/wp-content/uploads/2026/12/2026-27-Football-AAS-Social-Media-List.pdf#page=70
// Jersey/class checks: NFHS playoff team card, plus Bayer's and Klement's season film.
// https://www.nfhsnetwork.com/schools/muenster-high-school-muenster-high-school-tx/football/boys/varsity
// https://www.hudl.com/video/3/16668222/6aa594d8ce4e7441865f9f56
// https://fan.hudl.com/usa/tx/muenster/organization/21589/muenster-high-school/team/39075/boys-varsity-football/watch?b=QnJvYWRjYXN0Mzk1MTE0Mg%3D%3D
// Gomez's team history explicitly dates the move from JV to varsity to 2026.
// https://www.hudl.com/profile/19933915/Vyson-Gomez
const muenster2026: Pick<PlayerProfile, "name" | "jerseyNumber" | "grade" | "positions">[] = [
  { name: "Asher Hillis", jerseyNumber: "0", grade: "Sophomore", positions: ["QB", "K"] },
  { name: "Clayton Cunningham", jerseyNumber: "1", grade: "Senior", positions: ["WR"] },
  { name: "Dustyn Croft", jerseyNumber: "2", grade: "Junior", positions: ["TE"] },
  { name: "Carter Heller", jerseyNumber: "3", grade: "Senior", positions: ["QB"] },
  { name: "Jeremiah Franklin", jerseyNumber: "4", grade: "Senior", positions: ["WR"] },
  { name: "Collin Otto", jerseyNumber: "6", grade: "Senior", positions: ["TE"] },
  { name: "Maverick Bayer", jerseyNumber: "21", grade: "Senior", positions: ["RB", "FS"] },
  { name: "Brady Klement", jerseyNumber: "54", grade: "Senior", positions: ["MLB", "G"] },
  { name: "Brody Baggs" },
  { name: "Braxton Berend", positions: ["G"] },
  { name: "Carson Bindel", grade: "Senior" },
  { name: "Dax Binder", positions: ["K"] },
  { name: "Titan Binder", positions: ["S"] },
  { name: "Stockton Bryson" },
  { name: "Vyson Gomez" },
  { name: "Clay Luke", grade: "Senior" },
  { name: "Joseph Read", grade: "Senior" },
  { name: "Hayden Sicking", grade: "Senior" },
  { name: "Colt Walterscheid", positions: ["DT"] },
];

export const playerProfiles: PlayerProfile[] = [
  ...deLeonProfiles,
  ...muenster2026.map((player): PlayerProfile => ({
    ...player,
    playerId: getPlayerId("muenster", player.name, 2026),
    schoolSlug: "muenster",
    season: 2026,
    verificationStatus: "verified",
  })),
];
