import type { PassingStatLine, ReceivingStatLine, RushingStatLine } from "@/data/game-stats";

type SeasonLine<T> = Omit<T, "schoolSlug" | "player" | "playerId"> & { gamesPlayed?: number };

export type SeasonPlayer = {
  playerId: string;
  player: string;
  passing?: SeasonLine<PassingStatLine>;
  rushing?: SeasonLine<RushingStatLine>;
  receiving?: SeasonLine<ReceivingStatLine>;
  // A correction must explicitly account for a count lower than the historical logs.
  correctionNote?: string;
  // Source for a rushing yardage credit recorded without a carry.
  rushingYardageSource?: string;
  // Required if the identity has neither a profile nor a game log.
  newIdentitySource?: string;
};

// Last completed opponent and team game count, including playoffs.
// Completed-season reports only; active-season checkpoints are separately constrained.
export const closeout2026 = {
  "de-leon": [13, "Mason"], stamford: [12, "Windthorst"], albany: [11, "Crawford"],
  comanche: [10, "Hamilton"], goldthwaite: [13, "Santo"], cisco: [13, "Muenster"],
} as const;

// A reviewed snapshot is not a completed season. Replace this checkpoint with the
// verified 16-game final report after Lindale; never add the final twice.
export const checkpoints2026 = {
  stephenville: [15, "Davenport", "2026-12-12"],
} as const;

export type SeasonReport = {
  season: 2026;
  schoolSlug: keyof typeof closeout2026 | keyof typeof checkpoints2026;
  checkpointDate?: string;
  teamGames: number;
  through: string;
  source: string;
  includesPostseason: true;
  players: readonly SeasonPlayer[];
};

// Block unresolved identities and historical aliases as independent inputs.
// Resolving an alias must also preserve the old profile URL and logs.
export const pendingIdentities = new Set([
  "cisco-jayen-brackeen-2026", // managed roster spelling only
  "comanche-k-keeter-2026", // historical alias, never a separate report row
  "stamford-cason-whitfield-2026", // historical alias, never a separate report row
]);

// Reviewed school reports only. Keep drafts and source images outside this module.
export const seasonReports: readonly SeasonReport[] = [
  {
    "schoolSlug": "de-leon",
    "season": 2026,
    "teamGames": 13,
    "through": "Mason",
    "source": "2026 De Leon MaxPreps season report supplied Dec 14, 2026. Owner approved 21 lines on Dec 15, 2026. Beau Morris season passing excluded. Retain the two passing logs.",
    "includesPostseason": true,
    "players": [
      {
        "playerId": "de-leon-beau-morris-2026",
        "player": "Beau Morris",
        "rushing": {
          "gamesPlayed": 12,
          "yards": 210,
          "touchdowns": 1,
          "attempts": 22
        }
      },
      {
        "playerId": "de-leon-hud-price-2026",
        "player": "Hud Price",
        "passing": {
          "gamesPlayed": 13,
          "completions": 159,
          "attempts": 238,
          "yards": 1850,
          "touchdowns": 22,
          "interceptions": 5
        },
        "rushing": {
          "gamesPlayed": 13,
          "yards": 565,
          "touchdowns": 6,
          "attempts": 63
        }
      },
      {
        "playerId": "de-leon-lane-couch-2026",
        "player": "Lane Couch",
        "rushing": {
          "gamesPlayed": 13,
          "yards": 2124,
          "touchdowns": 27,
          "attempts": 243
        },
        "receiving": {
          "gamesPlayed": 13,
          "yards": 64,
          "touchdowns": 0,
          "receptions": 14
        }
      },
      {
        "playerId": "de-leon-bentley-lingle-2026",
        "player": "Bentley Lingle",
        "rushing": {
          "gamesPlayed": 11,
          "yards": 85,
          "touchdowns": 1,
          "attempts": 1
        },
        "receiving": {
          "gamesPlayed": 11,
          "yards": 131,
          "touchdowns": 1,
          "receptions": 6
        }
      },
      {
        "playerId": "de-leon-trenton-zmeskal-2026",
        "player": "Trenton Zmeskal",
        "rushing": {
          "gamesPlayed": 13,
          "yards": 6,
          "touchdowns": 1,
          "attempts": 1
        },
        "receiving": {
          "gamesPlayed": 13,
          "yards": 298,
          "touchdowns": 5,
          "receptions": 32
        }
      },
      {
        "playerId": "de-leon-bryce-burkeen-2026",
        "player": "Bryce Burkeen",
        "rushing": {
          "gamesPlayed": 13,
          "yards": 203,
          "touchdowns": 5,
          "attempts": 22
        },
        "receiving": {
          "gamesPlayed": 13,
          "yards": 858,
          "touchdowns": 12,
          "receptions": 78
        }
      },
      {
        "playerId": "de-leon-collin-mathews-2026",
        "player": "Collin Mathews",
        "rushing": {
          "gamesPlayed": 10,
          "yards": 40,
          "touchdowns": 0,
          "attempts": 1
        }
      },
      {
        "playerId": "de-leon-samuel-martinez-2026",
        "player": "Samuel Martinez",
        "rushing": {
          "gamesPlayed": 11,
          "yards": 107,
          "touchdowns": 3,
          "attempts": 31
        }
      },
      {
        "playerId": "de-leon-nathan-garza-2026",
        "player": "Nathan Garza",
        "newIdentitySource": "https://www.maxpreps.com/tx/de-leon/de-leon-bearcats/athletes/nathan-garza/football/stats/?careerid=26cjgl1k9lh99",
        "rushing": {
          "gamesPlayed": 1,
          "yards": 29,
          "touchdowns": 0,
          "attempts": 4
        }
      },
      {
        "playerId": "de-leon-ed-garcia-2026",
        "player": "Ed Garcia",
        "rushing": {
          "gamesPlayed": 7,
          "yards": 206,
          "touchdowns": 2,
          "attempts": 39
        }
      },
      {
        "playerId": "de-leon-mason-oxford-2026",
        "player": "Mason Oxford",
        "newIdentitySource": "https://www.maxpreps.com/tx/de-leon/de-leon-bearcats/athletes/mason-oxford/football/stats/?careerid=ssvhlsp9vco11",
        "rushing": {
          "gamesPlayed": 1,
          "yards": 8,
          "touchdowns": 0,
          "attempts": 1
        }
      },
      {
        "playerId": "de-leon-andrew-campbell-2026",
        "player": "Andrew Campbell",
        "receiving": {
          "gamesPlayed": 12,
          "yards": 191,
          "touchdowns": 1,
          "receptions": 11
        }
      },
      {
        "playerId": "de-leon-jayden-lindley-2026",
        "player": "Jayden Lindley",
        "receiving": {
          "gamesPlayed": 13,
          "yards": 296,
          "touchdowns": 3,
          "receptions": 18
        }
      },
      {
        "playerId": "de-leon-caden-morganstean-2026",
        "player": "Caden Morganstean",
        "receiving": {
          "gamesPlayed": 8,
          "yards": 40,
          "touchdowns": 0,
          "receptions": 2
        }
      },
      {
        "playerId": "de-leon-alex-reyna-2026",
        "player": "Alex Reyna",
        "receiving": {
          "gamesPlayed": 13,
          "yards": 4,
          "touchdowns": 0,
          "receptions": 1
        }
      },
      {
        "playerId": "de-leon-alex-silva-2026",
        "player": "Alex Silva",
        "receiving": {
          "gamesPlayed": 6,
          "yards": 9,
          "touchdowns": 0,
          "receptions": 1
        }
      }
    ]
  },
  {
    "schoolSlug": "stamford",
    "season": 2026,
    "teamGames": 12,
    "through": "Windthorst",
    "includesPostseason": true,
    "source": "Stamford 2026 MaxPreps report. Owner approved all 17 lines including C\u2019nai Whitfield. Rushing and receiving TD unavailable.",
    "players": [
      {
        "playerId": "stamford-miles-follis-2026",
        "player": "Miles Follis",
        "passing": {
          "gamesPlayed": 12,
          "completions": 187,
          "attempts": 275,
          "yards": 3291,
          "touchdowns": 42,
          "interceptions": 5
        },
        "rushing": {
          "gamesPlayed": 12,
          "yards": 174,
          "attempts": 35
        }
      },
      {
        "playerId": "stamford-slayden-young-2026",
        "player": "Slayden Young",
        "passing": {
          "gamesPlayed": 12,
          "completions": 2,
          "attempts": 2,
          "yards": 17,
          "touchdowns": 0,
          "interceptions": 0
        },
        "rushing": {
          "gamesPlayed": 12,
          "yards": 392,
          "attempts": 47
        },
        "receiving": {
          "gamesPlayed": 12,
          "yards": 1134,
          "receptions": 67
        }
      },
      {
        "playerId": "stamford-baylor-flow-2026",
        "player": "Baylor Flow",
        "rushing": {
          "gamesPlayed": 9,
          "yards": 90,
          "attempts": 12
        }
      },
      {
        "playerId": "stamford-josh-andruch-2026",
        "player": "Josh Andruch",
        "rushing": {
          "gamesPlayed": 4,
          "yards": 93,
          "attempts": 16
        }
      },
      {
        "playerId": "stamford-christopher-mccann-2026",
        "player": "Christopher McCann",
        "rushing": {
          "gamesPlayed": 12,
          "yards": 623,
          "attempts": 72
        },
        "receiving": {
          "gamesPlayed": 12,
          "yards": 15,
          "receptions": 1
        }
      },
      {
        "playerId": "stamford-brenham-walker-2026",
        "player": "Brenham Walker",
        "rushing": {
          "gamesPlayed": 8,
          "yards": 258,
          "attempts": 36
        },
        "receiving": {
          "gamesPlayed": 8,
          "yards": -4,
          "receptions": 1
        }
      },
      {
        "playerId": "stamford-karsten-hall-2026",
        "player": "Karsten Hall",
        "receiving": {
          "gamesPlayed": 9,
          "yards": 112,
          "receptions": 9
        }
      },
      {
        "playerId": "stamford-carlos-vega-2026",
        "player": "Carlos Vega",
        "receiving": {
          "gamesPlayed": 9,
          "yards": 14,
          "receptions": 1
        }
      },
      {
        "playerId": "stamford-brennan-armstrong-2026",
        "player": "Brennan Armstrong",
        "receiving": {
          "gamesPlayed": 12,
          "yards": 531,
          "receptions": 24
        }
      },
      {
        "playerId": "stamford-levi-vahlenkamp-2026",
        "player": "Levi Vahlenkamp",
        "receiving": {
          "gamesPlayed": 12,
          "yards": 1030,
          "receptions": 57
        }
      },
      {
        "playerId": "stamford-ace-martinez-2026",
        "player": "Ace Martinez",
        "receiving": {
          "gamesPlayed": 12,
          "yards": 463,
          "receptions": 24
        }
      },
      {
        "player": "C'nai Whitfield",
        "playerId": "stamford-c-nai-whitfield-2026",
        "receiving": {
          "gamesPlayed": 11,
          "yards": 11,
          "receptions": 2
        }
      }
    ]
  },
  {
    "schoolSlug": "albany",
    "season": 2026,
    "teamGames": 11,
    "through": "Crawford",
    "includesPostseason": true,
    "source": "Albany 2026 MaxPreps report. Owner approved all 16 lines, including both zero-carry credits, on Dec 15, 2026.",
    "players": [
      {
        "playerId": "albany-clay-chapman-2026",
        "player": "Clay Chapman",
        "passing": {
          "gamesPlayed": 11,
          "completions": 139,
          "attempts": 232,
          "yards": 1920,
          "touchdowns": 25,
          "interceptions": 7
        },
        "rushing": {
          "gamesPlayed": 11,
          "yards": 547,
          "touchdowns": 10,
          "attempts": 118
        }
      },
      {
        "playerId": "albany-blake-britting-2026",
        "player": "Blake Britting",
        "rushing": {
          "gamesPlayed": 11,
          "yards": 73,
          "touchdowns": 0,
          "attempts": 2
        },
        "receiving": {
          "gamesPlayed": 11,
          "yards": 702,
          "touchdowns": 9,
          "receptions": 48
        }
      },
      {
        "playerId": "albany-aiden-vickers-2026",
        "player": "Aiden Vickers",
        "rushing": {
          "gamesPlayed": 11,
          "yards": 127,
          "touchdowns": 1,
          "attempts": 3
        },
        "receiving": {
          "gamesPlayed": 11,
          "yards": 728,
          "touchdowns": 10,
          "receptions": 39
        }
      },
      {
        "playerId": "albany-lyle-wheeler-2026",
        "player": "Lyle Wheeler",
        "rushing": {
          "gamesPlayed": 11,
          "yards": 232,
          "touchdowns": 2,
          "attempts": 46
        },
        "receiving": {
          "gamesPlayed": 11,
          "yards": 81,
          "touchdowns": 1,
          "receptions": 14
        }
      },
      {
        "playerId": "albany-jakobi-roberson-2026",
        "player": "Jakobi Roberson",
        "rushing": {
          "gamesPlayed": 11,
          "yards": 663,
          "touchdowns": 11,
          "attempts": 127
        },
        "receiving": {
          "gamesPlayed": 11,
          "yards": 219,
          "touchdowns": 3,
          "receptions": 21
        }
      },
      {
        "playerId": "albany-adrian-salazar-2026",
        "player": "Adrian Salazar",
        "rushing": {
          "gamesPlayed": 2,
          "yards": 45,
          "touchdowns": 0,
          "attempts": 4
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/albany/albany-lions/athletes/player-21/football/stats/?careerid=g33rpqp0ue6bb"
      },
      {
        "playerId": "albany-sam-tidwell-2026",
        "player": "Sam Tidwell",
        "rushing": {
          "gamesPlayed": 11,
          "yards": 196,
          "touchdowns": 4,
          "attempts": 26
        }
      },
      {
        "playerId": "albany-colter-edgar-2026",
        "player": "Colter Edgar",
        "rushing": {
          "gamesPlayed": 11,
          "yards": 6,
          "touchdowns": 0,
          "attempts": 0
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/albany/albany-lions/athletes/colter-edgar/football/stats/?careerid=0mssi5e7l8f66",
        "rushingYardageSource": "https://www.maxpreps.com/tx/football/game/albany-vs-hamlin/11-6-2026/?c=e4beae96-8bcd-4073-a89d-c3bd2000c92d&tab=Stats"
      },
      {
        "playerId": "albany-zane-green-2026",
        "player": "Zane Green",
        "rushing": {
          "gamesPlayed": 6,
          "yards": 1,
          "touchdowns": 0,
          "attempts": 0
        },
        "rushingYardageSource": "https://www.maxpreps.com/tx/albany/albany-lions/athletes/zane-green/?careerid=tb1l29ets9qff",
        "correctionNote": "Season report shows no carries and one rushing yard. MaxPreps credits the yard against Hawley. The Hawley team line is 33 carries for 249, compared with 34 for 248 across the weekly rows. Retain the game log as recorded."
      },
      {
        "playerId": "albany-wesley-gleitz-2026",
        "player": "Wesley Gleitz",
        "receiving": {
          "gamesPlayed": 8,
          "yards": 109,
          "touchdowns": 1,
          "receptions": 11
        }
      },
      {
        "playerId": "albany-levi-murphy-2026",
        "player": "Levi Murphy",
        "receiving": {
          "gamesPlayed": 11,
          "yards": 70,
          "touchdowns": 1,
          "receptions": 4
        }
      }
    ]
  },
  {
    "schoolSlug": "comanche",
    "season": 2026,
    "teamGames": 10,
    "through": "Hamilton",
    "includesPostseason": true,
    "source": "2026 Comanche season report supplied and approved December 15, 2026. Preserve 70 completions and 71 receptions. Keep one Kye Keeter season entry and both historical profile URLs.",
    "players": [
      {
        "playerId": "comanche-zaden-tello-2026",
        "player": "Zaden Tello",
        "passing": {
          "gamesPlayed": 9,
          "completions": 0,
          "attempts": 1,
          "yards": 0,
          "touchdowns": 0,
          "interceptions": 0
        },
        "rushing": {
          "gamesPlayed": 9,
          "yards": 546,
          "touchdowns": 7,
          "attempts": 69
        },
        "receiving": {
          "gamesPlayed": 9,
          "yards": 230,
          "touchdowns": 2,
          "receptions": 16
        }
      },
      {
        "playerId": "comanche-cooper-welch-2026",
        "player": "Cooper Welch",
        "passing": {
          "gamesPlayed": 10,
          "completions": 70,
          "attempts": 161,
          "yards": 1018,
          "touchdowns": 10,
          "interceptions": 5
        },
        "rushing": {
          "gamesPlayed": 10,
          "yards": 192,
          "touchdowns": 2,
          "attempts": 26
        }
      },
      {
        "playerId": "comanche-elijah-ozuna-2026",
        "player": "Elijah Ozuna",
        "rushing": {
          "gamesPlayed": 10,
          "yards": 280,
          "touchdowns": 0,
          "attempts": 29
        },
        "receiving": {
          "gamesPlayed": 10,
          "yards": 185,
          "touchdowns": 2,
          "receptions": 10
        }
      },
      {
        "playerId": "comanche-damian-aguilar-2026",
        "player": "Damian Aguilar",
        "rushing": {
          "gamesPlayed": 10,
          "yards": 33,
          "touchdowns": 1,
          "attempts": 7
        },
        "receiving": {
          "gamesPlayed": 10,
          "yards": 36,
          "touchdowns": 0,
          "receptions": 4
        }
      },
      {
        "playerId": "comanche-adrian-guerrero-2026",
        "player": "Adrian Guerrero",
        "rushing": {
          "gamesPlayed": 10,
          "yards": 23,
          "touchdowns": 1,
          "attempts": 4
        },
        "receiving": {
          "gamesPlayed": 10,
          "yards": 75,
          "touchdowns": 1,
          "receptions": 4
        }
      },
      {
        "playerId": "comanche-ladanian-smith-2026",
        "player": "Ladanian Smith",
        "rushing": {
          "gamesPlayed": 10,
          "yards": 551,
          "touchdowns": 7,
          "attempts": 124
        },
        "receiving": {
          "gamesPlayed": 10,
          "yards": 0,
          "touchdowns": 0,
          "receptions": 2
        }
      },
      {
        "playerId": "comanche-nicolas-anaya-2026",
        "player": "Nicolas Anaya",
        "rushing": {
          "gamesPlayed": 9,
          "yards": 346,
          "touchdowns": 1,
          "attempts": 43
        },
        "receiving": {
          "gamesPlayed": 9,
          "yards": 7,
          "touchdowns": 0,
          "receptions": 2
        }
      },
      {
        "playerId": "comanche-junior-gomez-2026",
        "player": "Junior Gomez",
        "receiving": {
          "gamesPlayed": 9,
          "yards": 2,
          "touchdowns": 0,
          "receptions": 1
        }
      },
      {
        "playerId": "comanche-brady-gaines-2026",
        "player": "Brady Gaines",
        "receiving": {
          "gamesPlayed": 4,
          "yards": 77,
          "touchdowns": 0,
          "receptions": 2
        }
      },
      {
        "playerId": "comanche-lukas-morgan-2026",
        "player": "Lukas Morgan",
        "receiving": {
          "gamesPlayed": 8,
          "yards": 226,
          "touchdowns": 3,
          "receptions": 15
        }
      },
      {
        "playerId": "comanche-kye-keeter-2026",
        "player": "Kye Keeter",
        "receiving": {
          "gamesPlayed": 8,
          "yards": 97,
          "touchdowns": 1,
          "receptions": 8
        }
      },
      {
        "playerId": "comanche-caiden-vargas-2026",
        "player": "Caiden Vargas",
        "receiving": {
          "gamesPlayed": 7,
          "yards": 28,
          "touchdowns": 0,
          "receptions": 1
        }
      },
      {
        "playerId": "comanche-adrian-molina-2026",
        "player": "Adrian Molina",
        "receiving": {
          "gamesPlayed": 10,
          "yards": 47,
          "touchdowns": 0,
          "receptions": 5
        }
      },
      {
        "playerId": "comanche-sutton-fishback-2026",
        "player": "Sutton Fishback",
        "receiving": {
          "gamesPlayed": 7,
          "yards": 8,
          "touchdowns": 1,
          "receptions": 1
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/comanche/comanche-indians/athletes/sutton-fishback/football/stats/?careerid=kc7gqa8jarvtd"
      }
    ]
  },
  {
    "season": 2026,
    "schoolSlug": "cisco",
    "through": "Muenster",
    "teamGames": 13,
    "source": "Owner-supplied Cisco season reports through Muenster, checked against MaxPreps roster and individual profiles",
    "includesPostseason": true,
    "players": [
      {
        "playerId": "cisco-landry-vosburg-2026",
        "player": "Landry Vosburg",
        "passing": {
          "gamesPlayed": 13,
          "completions": 0,
          "attempts": 1,
          "yards": 0,
          "touchdowns": 0,
          "interceptions": 0
        },
        "rushing": {
          "gamesPlayed": 13,
          "yards": 1050,
          "touchdowns": 12,
          "attempts": 127
        },
        "receiving": {
          "gamesPlayed": 13,
          "yards": 192,
          "touchdowns": 3,
          "receptions": 15
        }
      },
      {
        "playerId": "cisco-colby-mcilroy-2026",
        "player": "Colby McIlroy",
        "passing": {
          "gamesPlayed": 13,
          "completions": 110,
          "attempts": 185,
          "yards": 1920,
          "touchdowns": 20,
          "interceptions": 6
        },
        "rushing": {
          "gamesPlayed": 13,
          "yards": 611,
          "touchdowns": 16,
          "attempts": 157
        }
      },
      {
        "playerId": "cisco-corbin-harrison-2026",
        "player": "Corbin Harrison",
        "rushing": {
          "gamesPlayed": 13,
          "yards": 164,
          "touchdowns": 1,
          "attempts": 20
        },
        "receiving": {
          "gamesPlayed": 13,
          "yards": 306,
          "touchdowns": 2,
          "receptions": 21
        }
      },
      {
        "playerId": "cisco-gage-johnson-2026",
        "player": "Gage Johnson",
        "rushing": {
          "gamesPlayed": 13,
          "yards": 92,
          "touchdowns": 2,
          "attempts": 8
        },
        "receiving": {
          "gamesPlayed": 13,
          "yards": 222,
          "touchdowns": 0,
          "receptions": 18
        }
      },
      {
        "playerId": "cisco-july-johnson-2026",
        "player": "July Johnson",
        "rushing": {
          "gamesPlayed": 13,
          "yards": 922,
          "touchdowns": 12,
          "attempts": 118
        },
        "receiving": {
          "gamesPlayed": 13,
          "yards": 66,
          "touchdowns": 1,
          "receptions": 5
        }
      },
      {
        "playerId": "cisco-casey-holton-2026",
        "player": "Casey Holton",
        "rushing": {
          "gamesPlayed": 10,
          "yards": 51,
          "touchdowns": 1,
          "attempts": 1
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/cisco/cisco-loboes/athletes/casey-holton/football/stats/?careerid=8j8kg1k4h6vi2"
      },
      {
        "playerId": "cisco-khylan-allen-2026",
        "player": "Khylan Allen",
        "rushing": {
          "gamesPlayed": 1,
          "yards": 119,
          "touchdowns": 2,
          "attempts": 9
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/cisco/cisco-loboes/athletes/player-22/football/stats/?careerid=maam06q2tf5ue"
      },
      {
        "playerId": "cisco-javen-brackeen-2026",
        "player": "Javen Brackeen",
        "rushing": {
          "gamesPlayed": 4,
          "yards": 15,
          "touchdowns": 1,
          "attempts": 4
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/cisco/cisco-loboes/athletes/javen-brackeen/football/stats/?careerid=dmrkf0devpri2"
      },
      {
        "playerId": "cisco-kreed-hicks-2026",
        "player": "Kreed Hicks",
        "rushing": {
          "gamesPlayed": 1,
          "yards": 35,
          "touchdowns": 0,
          "attempts": 2
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/cisco/cisco-loboes/athletes/player-31/football/stats/?careerid=evufgg764ia88"
      },
      {
        "playerId": "cisco-lane-morgan-2026",
        "player": "Lane Morgan",
        "rushing": {
          "gamesPlayed": 1,
          "yards": 4,
          "touchdowns": 1,
          "attempts": 2
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/cisco/cisco-loboes/athletes/player-42/football/stats/?careerid=v8bfs2l30sr88"
      },
      {
        "playerId": "cisco-hudson-hernandez-2026",
        "player": "Hudson Hernandez",
        "rushing": {
          "gamesPlayed": 12,
          "yards": -1,
          "touchdowns": 0,
          "attempts": 1
        }
      },
      {
        "playerId": "cisco-garrett-offutt-2026",
        "player": "Garrett Offutt",
        "rushing": {
          "gamesPlayed": 13,
          "yards": 18,
          "touchdowns": 1,
          "attempts": 3
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/cisco/cisco-loboes/athletes/garrett-offutt/football/stats/?careerid=a6b1n2p4o7mk4"
      },
      {
        "playerId": "cisco-kap-nichols-2026",
        "player": "Kap Nichols",
        "rushing": {
          "gamesPlayed": 1,
          "yards": 1,
          "touchdowns": 0,
          "attempts": 1
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/cisco/cisco-loboes/athletes/player-83/football/stats/?careerid=kmd29qpaf8255"
      },
      {
        "playerId": "cisco-cannon-harris-2026",
        "player": "Cannon Harris",
        "receiving": {
          "gamesPlayed": 12,
          "yards": 611,
          "touchdowns": 10,
          "receptions": 30
        }
      },
      {
        "playerId": "cisco-carter-toof-2026",
        "player": "Carter Toof",
        "receiving": {
          "gamesPlayed": 13,
          "yards": 398,
          "touchdowns": 3,
          "receptions": 14
        }
      },
      {
        "playerId": "cisco-terrick-hernandez-2026",
        "player": "Terrick Hernandez",
        "receiving": {
          "gamesPlayed": 13,
          "yards": 125,
          "touchdowns": 1,
          "receptions": 7
        }
      }
    ]
  },
  {
    "schoolSlug": "stephenville",
    "season": 2026,
    "teamGames": 15,
    "through": "Davenport",
    "checkpointDate": "2026-12-12",
    "includesPostseason": true,
    "source": "Owner-supplied December 14, 2026 MaxPreps season report, Assignment 004 (through December 12 Davenport semifinal); 22 reviewed offensive lines. Owner authorized pre-championship checkpoint December 17. Preserve 206 completions vs 205 receptions and all seven original game logs. Source: https://www.maxpreps.com/tx/stephenville/stephenville-yellowjackets/football/stats/. Replace with verified cumulative report through Lindale.",
    "players": [
      {
        "playerId": "stephenville-trot-jordan-2026",
        "player": "Trot Jordan",
        "passing": {
          "gamesPlayed": 15,
          "completions": 198,
          "attempts": 288,
          "yards": 3806,
          "touchdowns": 46,
          "interceptions": 7
        },
        "rushing": {
          "gamesPlayed": 15,
          "attempts": 83,
          "yards": 790,
          "touchdowns": 16
        }
      },
      {
        "playerId": "stephenville-grayson-copeland-2026",
        "player": "Grayson Copeland",
        "passing": {
          "gamesPlayed": 9,
          "completions": 8,
          "attempts": 11,
          "yards": 96,
          "touchdowns": 1,
          "interceptions": 0
        },
        "rushing": {
          "gamesPlayed": 9,
          "attempts": 7,
          "yards": 19,
          "touchdowns": 1
        }
      },
      {
        "playerId": "stephenville-zyler-mcclendon-2026",
        "player": "Zyler McClendon",
        "rushing": {
          "gamesPlayed": 10,
          "attempts": 172,
          "yards": 1281,
          "touchdowns": 16
        },
        "receiving": {
          "gamesPlayed": 10,
          "receptions": 9,
          "yards": 83,
          "touchdowns": 0
        }
      },
      {
        "playerId": "stephenville-caleb-gleason-2026",
        "player": "Caleb Gleason",
        "rushing": {
          "gamesPlayed": 11,
          "attempts": 89,
          "yards": 614,
          "touchdowns": 5
        },
        "receiving": {
          "gamesPlayed": 11,
          "receptions": 4,
          "yards": 28,
          "touchdowns": 0
        }
      },
      {
        "playerId": "stephenville-karson-bernal-2026",
        "player": "Karson Bernal",
        "rushing": {
          "gamesPlayed": 15,
          "attempts": 36,
          "yards": 183,
          "touchdowns": 1
        }
      },
      {
        "playerId": "stephenville-mason-shaver-2026",
        "player": "Mason Shaver",
        "rushing": {
          "gamesPlayed": 7,
          "attempts": 21,
          "yards": 116,
          "touchdowns": 1
        },
        "receiving": {
          "gamesPlayed": 7,
          "receptions": 3,
          "yards": 40,
          "touchdowns": 0
        }
      },
      {
        "playerId": "stephenville-carter-vanzandt-2026",
        "player": "Carter VanZandt",
        "rushing": {
          "gamesPlayed": 15,
          "attempts": 11,
          "yards": 46,
          "touchdowns": 4
        }
      },
      {
        "playerId": "stephenville-caden-monk-2026",
        "player": "Caden Monk",
        "rushing": {
          "gamesPlayed": 15,
          "attempts": 2,
          "yards": 17,
          "touchdowns": 0
        },
        "receiving": {
          "gamesPlayed": 15,
          "receptions": 87,
          "yards": 1638,
          "touchdowns": 16
        }
      },
      {
        "playerId": "stephenville-hunter-langford-2026",
        "player": "Hunter Langford",
        "rushing": {
          "gamesPlayed": 9,
          "attempts": 2,
          "yards": 15,
          "touchdowns": 0
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/stephenville/stephenville-yellowjackets/athletes/hunter-langford/football/stats/?careerid=f5lr8u4tu9fl5"
      },
      {
        "playerId": "stephenville-gael-nunez-2026",
        "player": "Gael Nunez",
        "rushing": {
          "gamesPlayed": 2,
          "attempts": 1,
          "yards": 3,
          "touchdowns": 0
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/stephenville/stephenville-yellowjackets/athletes/gael-nunez/football/stats/?careerid=er6o4ugvnmk11"
      },
      {
        "playerId": "stephenville-adan-jergins-2026",
        "player": "Adan Jergins",
        "receiving": {
          "gamesPlayed": 15,
          "receptions": 51,
          "yards": 1343,
          "touchdowns": 22
        }
      },
      {
        "playerId": "stephenville-pecos-tally-2026",
        "player": "Pecos Tally",
        "receiving": {
          "gamesPlayed": 11,
          "receptions": 23,
          "yards": 390,
          "touchdowns": 3
        }
      },
      {
        "playerId": "stephenville-jhett-banuelos-2026",
        "player": "Jhett Banuelos",
        "receiving": {
          "gamesPlayed": 10,
          "receptions": 17,
          "yards": 249,
          "touchdowns": 2
        }
      },
      {
        "playerId": "stephenville-kendall-douglas-2026",
        "player": "Kendall Douglas",
        "receiving": {
          "gamesPlayed": 5,
          "receptions": 6,
          "yards": 72,
          "touchdowns": 1
        }
      },
      {
        "playerId": "stephenville-hudson-devivo-2026",
        "player": "Hudson Devivo",
        "receiving": {
          "gamesPlayed": 3,
          "receptions": 4,
          "yards": 44,
          "touchdowns": 2
        }
      },
      {
        "playerId": "stephenville-daniel-cervantes-2026",
        "player": "Daniel Cervantes",
        "receiving": {
          "gamesPlayed": 14,
          "receptions": 1,
          "yards": 15,
          "touchdowns": 1
        },
        "newIdentitySource": "https://www.maxpreps.com/tx/stephenville/stephenville-yellowjackets/athletes/daniel-cervantes/football/stats/?careerid=kbfoe3n1iposc"
      }
    ]
  }
];
