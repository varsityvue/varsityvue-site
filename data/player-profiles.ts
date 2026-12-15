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

type RosterRow = [
  number: string,
  name: string,
  grade: NonNullable<PlayerProfile["grade"]>,
  positions: string[],
  height?: string,
  weight?: number,
];

function rosterProfiles2026(schoolSlug: string, roster: RosterRow[]): PlayerProfile[] {
  return roster.map(([jerseyNumber, name, grade, positions, height, weight]) => ({
    playerId: getPlayerId(schoolSlug, name, 2026),
    season: 2026,
    schoolSlug,
    jerseyNumber,
    name,
    grade,
    positions,
    height,
    weight,
    verificationStatus: "verified",
  }));
}

// 2026 state rosters. Preserve the submitted third positions and Bremond measurements.
// https://www.uiltexas.org/football/state-team-mp/bremond-2026-2027-football
// https://www.maxpreps.com/tx/bremond/bremond-tigers/football/roster/
const bremondProfiles = rosterProfiles2026("bremond", [
  ["0", "Zabrayden Nobles", "Junior", ["WR", "CB"], "5′8″", 160],
  ["1", "Tyriq Scott", "Senior", ["DT", "OLB", "RB"], "6′2″", 235],
  ["2", "Jace Screws", "Freshman", ["RB", "DB"], "5′6″", 140],
  ["3", "Jhett Yanowski", "Sophomore", ["WR", "DB", "QB"], "5′10″", 140],
  ["4", "Rashaud McGee", "Sophomore", ["DE", "RB"], "6′3″", 220],
  ["5", "Jaden Scott", "Junior", ["WR", "RB", "OLB"], "6′2″", 195],
  ["6", "Jeramiah Morgan", "Junior", ["WR", "DB"], "6′1″", 200],
  ["7", "Jeremiah Scott", "Senior", ["CB", "WR"], "6′5″", 195],
  ["8", "Sam Kasowski", "Junior", ["QB", "ILB"], "5′11″", 205],
  ["9", "Chance Firebaugh", "Freshman", ["FS", "WR", "QB"], "5′8″", 160],
  ["10", "Nehemiah Nobles", "Sophomore", ["CB", "WR"], "5′9″", 150],
  ["11", "Jaxson Griffin", "Freshman", ["DB", "QB"], "6′1″", 170],
  ["12", "Braylan Boxley", "Junior", ["RB", "MLB"], "5′9″", 170],
  ["13", "Charlie Swick", "Freshman", ["WR", "DB"], "5′9″", 140],
  ["14", "Julian Ponce", "Sophomore", ["K", "DB", "WR"], "5′8″", 140],
  ["15", "Cayden Wilson", "Sophomore", ["WR", "DB"], "5′7″", 160],
  ["19", "Coltyn Burgess", "Freshman", ["WR", "DB"], "5′8″", 140],
  ["20", "Giovanni Jackson", "Sophomore", ["WR", "OLB"], "6′0″", 170],
  ["24", "Trae Roberts", "Sophomore", ["WR", "DB"], "6′0″", 160],
  ["33", "Zack Waddle", "Senior", ["ILB"], "6′1″", 175],
  ["50", "Brock Friemel", "Freshman", ["K", "OL", "LB"], "6′0″", 195],
  ["51", "Caleb Thomason", "Senior", ["DE"], "5′9″", 160],
  ["52", "Alejandro Martinez", "Sophomore", ["DT", "OL"], "5′10″", 180],
  ["53", "Logan Camp", "Junior", ["OG", "DL"], "6′0″", 180],
  ["54", "Wes Bodiford", "Senior", ["OT", "DT"], "6′0″", 210],
  ["55", "Elijah Twilley", "Sophomore", ["OT"], "6′3″", 190],
  ["56", "Reid Pruitt", "Freshman", ["OL", "DL"], "5′10″", 180],
  ["57", "Carson Tullous", "Senior", ["DL", "OL"], "6′1″", 250],
  ["59", "Wyatt Little", "Junior", ["C"], "6′2″", 190],
  ["62", "Jake Yezak", "Freshman", ["OG", "LB"], "6′1″", 190],
  ["63", "Russell Zimmerman", "Junior", ["OL", "DL"], "5′10″", 235],
  ["65", "Colton Zimmerman", "Freshman", ["OL", "DL"], "5′11″", 170],
  ["66", "Jack Nickels", "Senior", ["DT", "OL"], "6′0″", 300],
  ["75", "James Duncan", "Senior", ["C", "DT", "OL"], "6′4″", 280],
  ["78", "Aidan Samford", "Junior", ["OL", "DL"], "6′3″", 320],
]);

// https://www.uiltexas.org/football/state-team-mp/windthorst-2026-2027-football
// https://www.maxpreps.com/tx/windthorst/windthorst-trojans/football/roster/
const windthorstProfiles = rosterProfiles2026("windthorst", [
  ["2", "John Crenshaw", "Sophomore", ["RB", "MLB"]],
  ["3", "Brock Belcher", "Senior", ["QB", "FS"]],
  ["4", "Ruben Willden", "Senior", ["WR"]],
  ["5", "Hayden Cavazos", "Senior", ["MLB", "TE"]],
  ["6", "Brodie Belz", "Senior", ["WR", "K", "CB"]],
  ["8", "Kastin Wolf", "Freshman", ["OLB"]],
  ["9", "Gunner Wyrick", "Freshman", ["ILB", "RB"]],
  ["10", "Aiden Stark", "Junior", ["WR", "CB"]],
  ["11", "Billy Ray Thompson", "Freshman", ["RB"]],
  ["12", "Braidan Messineo", "Senior", ["CB", "WR"]],
  ["13", "Stoney Belz", "Freshman", ["FS", "WR"]],
  ["18", "Rodie Yearian", "Senior", ["TE", "OLB"]],
  ["19", "Barrett Wolf", "Freshman", ["FS", "WR"]],
  ["21", "Elijah Frank", "Freshman", ["WR", "CB"]],
  ["22", "Adam Barton", "Senior", ["RB", "OLB"]],
  ["24", "Phillip Prespentt", "Junior", ["OLB"]],
  ["25", "Dreyken Schenk", "Freshman", ["CB", "WR"]],
  ["33", "Carter Byars", "Sophomore", ["WR", "CB"]],
  ["42", "Favian Sanchez", "Freshman", ["CB"]],
  ["49", "Evan Sanchez", "Senior", ["WR", "CB"]],
  ["50", "Mitchell Romero", "Freshman", ["C"]],
  ["55", "Luke McCorkle", "Sophomore", ["DL", "OL"]],
  ["56", "Hudson Conrady", "Junior", ["C"]],
  ["58", "Joel Anzua", "Senior", ["DE", "T"]],
  ["59", "Ruben Garcia", "Junior", ["OL", "DE"]],
  ["60", "Colby Vieth", "Senior", ["G", "DT"]],
  ["61", "Landyn Hale", "Senior", ["DE", "OL"]],
  ["65", "Austin Saenz", "Freshman", ["DL", "OL"]],
  ["72", "Graham Berend", "Freshman", ["DL", "OL"]],
  ["75", "Colton Berend", "Freshman", ["DT", "C"]],
  ["76", "Vantley Farris", "Junior", ["DE", "OL"]],
  ["77", "Isaac Montoya", "Freshman", ["DT", "OL"]],
  ["79", "Eddie Vieth", "Senior", ["G", "DE"]],
  ["84", "Koby Talley", "Sophomore", ["WR"]],
  ["89", "Daniel McGregor", "Senior", ["WR", "CB"]],
]);

export const playerProfiles: PlayerProfile[] = [
  ...bremondProfiles,
  ...windthorstProfiles,
  ...deLeonProfiles,
  ...muenster2026.map((player): PlayerProfile => ({
    ...player,
    playerId: getPlayerId("muenster", player.name, 2026),
    schoolSlug: "muenster",
    season: 2026,
    verificationStatus: "verified",
  })),
];
