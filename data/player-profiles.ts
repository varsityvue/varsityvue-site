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

// Owner-submitted 2026 varsity roster, matched to the UIL state team list.
// https://www.uiltexas.org/football/state-team-mp/muenster-2026-2027-football
// Preserve previously documented kicking roles for Hillis and Dax Binder.
const muensterProfiles = rosterProfiles2026("muenster", [
  ["0", "Asher Hillis", "Sophomore", ["QB", "LB", "K"], "5′10″", 160],
  ["1", "Clayton Cunningham", "Senior", ["WR", "CB"], "5′10″", 155],
  ["2", "Dustyn Croft", "Junior", ["TE", "DE"], "6′3″", 210],
  ["3", "Carter Heller", "Senior", ["QB"], "5′8″", 185],
  ["4", "Jeremiah Franklin", "Senior", ["WR", "CB"], "5′9″", 145],
  ["6", "Collin Otto", "Senior", ["TE", "LB"], "6′2″", 210],
  ["7", "Josh Baird", "Sophomore", ["DE", "TE"], "5′9″", 160],
  ["9", "Ryan Krebs", "Junior", ["WR", "CB"], "5′8″", 145],
  ["10", "James Fleitman", "Sophomore", ["WR", "SS"], "5′9″", 145],
  ["12", "Carson Bindel", "Senior", ["LB"], "5′8″", 150],
  ["13", "Carson Klement", "Junior", ["SS", "WR"], "5′10″", 165],
  ["15", "Dalton Miller", "Junior", ["WR", "CB"], "5′8″", 145],
  ["21", "Maverick Bayer", "Senior", ["RB", "FS"], "5′8″", 185],
  ["22", "Titan Binder", "Sophomore", ["FS", "RB"], "5′10″", 165],
  ["23", "Dax Binder", "Senior", ["P", "K"], "6′2″", 170],
  ["32", "Brody Baggs", "Junior", ["TE", "LB"], "6′0″", 175],
  ["44", "Zec Schilling", "Sophomore", ["TE", "DE"], "6′0″", 170],
  ["50", "Braxton Berend", "Sophomore", ["OL", "DT"], "6′1″", 220],
  ["51", "Stockton Bryson", "Sophomore", ["LB", "OL"], "5′10″", 155],
  ["52", "Joseph Read", "Senior", ["DE", "OL"], "6′2″", 170],
  ["54", "Brady Klement", "Senior", ["MLB", "G"], "5′8″", 155],
  ["55", "Brody Charles", "Senior", ["OL", "DT"], "6′0″", 190],
  ["56", "Hayden Sicking", "Senior", ["DT"], "5′10″", 165],
  ["57", "Clay Luke", "Senior", ["OL", "DT"], "6′4″", 240],
  ["58", "Vyson Gomez", "Junior", ["LB", "OG"], "5′8″", 155],
  ["60", "Douglas Hacker", "Senior", ["DT"], "5′10″", 170],
  ["62", "Colt Walterscheid", "Senior", ["DT", "OT"], "5′10″", 250],
  ["71", "Colton Lee", "Junior", ["OL", "DT"], "6′0″", 225],
  ["72", "Mason Bayer", "Junior", ["DE", "OC"], "5′11″", 170],
  ["74", "Zadok Schilling", "Senior", ["DE", "OL"], "6′1″", 180],
  ["78", "Christopher Hernandez", "Junior", ["DT", "T"], "6′0″", 250],
  ["88", "Reed Rash", "Sophomore", ["WR", "CB"], "5′9″", 145],
]);

// Owner-submitted roster matched to UIL; dimensions retained only where supplied.
// https://www.uiltexas.org/football/state-team-mp/shiner-2026-2027-football
const shinerProfiles = rosterProfiles2026("shiner", [
  ["1", "Domingo Rosales", "Freshman", ["RB", "DL"]],
  ["2", "Bode Werner", "Senior", ["TE", "DE"]],
  ["3", "Caleb Cowan", "Senior", ["RB", "DB"]],
  ["4", "Quincy Jones", "Senior", ["RB", "DB"], "6′0″", 160],
  ["5", "Stephon Bradley Jr.", "Senior", ["WR", "DB"], "6′1″", 153],
  ["6", "Tyler Harvey", "Junior", ["RB", "DB"], "5′9″", 140],
  ["7", "Clayton Fric", "Senior", ["RB", "LB"], "5′8″", 155],
  ["8", "Carson Brown", "Senior", ["TE", "DE"], "6′2″", 180],
  ["9", "Levi Werner", "Sophomore", ["QB", "DB"]],
  ["10", "Killian McDonald", "Freshman", ["TE", "MLB"]],
  ["11", "Kaden Neskora", "Junior", ["TE", "DE"], "5′11″", 165],
  ["12", "Landen Christensen", "Senior", ["TE", "DE"]],
  ["14", "Brycen Rosales", "Junior", ["TE", "DT"]],
  ["15", "Anthony Hernandez", "Junior", ["WR", "DB"]],
  ["16", "Keegan Eaton", "Junior", ["WR", "DB"]],
  ["17", "Reid Simper", "Freshman", ["WR", "DB"]],
  ["18", "Grayson Neskora", "Freshman", ["WR", "LB"]],
  ["20", "Zane Nitsch", "Sophomore", ["RB", "DB"]],
  ["21", "Ismael Zamora", "Junior", ["RB", "DE"], "5′8″", 156],
  ["22", "Triston Vesely", "Junior", ["RB", "LB"]],
  ["23", "Kadarius Scott", "Junior", ["WR", "DB"]],
  ["24", "Luke Polasek", "Freshman", ["RB", "DB"]],
  ["25", "Jacob Migl", "Sophomore", ["WR", "DB"]],
  ["26", "Carson Christensen", "Sophomore", ["RB", "LB"]],
  ["27", "Colby Nichols", "Junior", ["RB", "OLB"], "5′7″", 150],
  ["28", "Wyatt Wiederhold", "Sophomore", ["WR", "DB"]],
  ["32", "Brodie Joslin", "Sophomore", ["WR", "DB"]],
  ["33", "Stevie Rosenbaum", "Sophomore", ["WR", "CB"]],
  ["34", "Brayden Garner", "Junior", ["TE", "LB"], "5′8″", 135],
  ["44", "Brody Popp", "Junior", ["TE", "LB"], "5′10″", 175],
  ["48", "Wade Johnson", "Freshman", ["WR", "DB"]],
  ["50", "Luke Dierlam", "Junior", ["OL", "LB"]],
  ["55", "Mathew Hernandez", "Freshman", ["OL", "DL"]],
  ["57", "Hunter Hopkins", "Sophomore", ["OL", "DT"]],
  ["61", "Elijah Mesa", "Senior", ["OL", "LB"]],
  ["63", "Jaxon Beal", "Sophomore", ["OL", "DL"]],
  ["64", "Tobias Gipson", "Sophomore", ["OL", "DE"]],
  ["66", "Grant Baros", "Senior", ["OL", "LB"]],
  ["67", "Marquise Upshaw", "Senior", ["OL", "DT"]],
  ["70", "Clay Spann", "Senior", ["OL", "DT"]],
  ["71", "Gavyn Lopez", "Senior", ["OL", "DE"]],
  ["72", "Jayden Malina", "Sophomore", ["OL", "DT"]],
  ["73", "Sulyvan Lopez", "Junior", ["OL", "DT"]],
  ["74", "Jaxon Werner", "Freshman", ["OL", "DE"]],
  ["77", "Joseph Moore", "Senior", ["OT", "DT"]],
  ["78", "Kaleb Matula", "Senior", ["OL", "DL"]],
  ["79", "Tristan Wick", "Sophomore", ["OL", "DT"]],
]);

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
  ...muensterProfiles,
  ...shinerProfiles,
];
