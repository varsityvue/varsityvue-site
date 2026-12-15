export type StatAvailability = "verified" | "partial" | "pending" | "unavailable";

export type GameStatAvailability = {
  status: StatAvailability;
  note?: string;
};

const DEFAULT_PENDING_NOTE =
  "Verified individual statistics have not yet been made available. VarsityVue adds game statistics as reliable data is received.";

export const gameStatAvailability: Record<string, GameStatAvailability> = {
  "2026-regional-semifinal-2a-d2-ii-2": { status: "partial", note: "Goldthwaite offensive player lines only. Rushing totals reflect the listed players." },
  "2026-area-2a-d2-ii-3": { status: "partial", note: "Goldthwaite offensive player lines only. Rushing totals reflect the listed players." },
  "goldthwaite-vs-hubbard-2026-bi-district": { status: "partial", note: "Goldthwaite offensive player lines only. Rushing totals reflect the listed players." },
  "goldthwaite-at-stamford-2026-week-10": { status: "partial", note: "Goldthwaite offensive player lines only. Rushing totals reflect the listed players." },
  "cross-plains-at-goldthwaite-2026-week-9": { status: "partial", note: "Goldthwaite offensive player lines only. Rushing totals reflect the listed players." },
  "cisco-at-hawley-2026-week-8": { status: "pending", note: "Quarter scores are available. Cisco's Week 8 team and player statistics have not yet been provided; no Hawley offensive statistics were included in this batch." },
  "goldthwaite-at-albany-2026-week-8": { status: "partial", note: "Coach-supplied offense and quarter scores are available for Goldthwaite and Albany. Other statistical categories were not supplied." },

  "santo-at-chilton-2026-week-1": {
    status: "pending",
    note: DEFAULT_PENDING_NOTE,
  },
  "santo-at-dublin-2026-week-2": {
    status: "pending",
    note: DEFAULT_PENDING_NOTE,
  },
  "haskell-at-santo-2026-week-3": {
    status: "pending",
    note: DEFAULT_PENDING_NOTE,
  },
  "holland-at-hico-2026-week-1": {
    status: "pending",
    note: DEFAULT_PENDING_NOTE,
  },
  "cross-plains-at-hico-2026-week-2": {
    status: "pending",
    note: DEFAULT_PENDING_NOTE,
  },
  "hico-at-moody-2026-week-3": {
    status: "pending",
    note: DEFAULT_PENDING_NOTE,
  },
  "stamford-at-hawley-2026-week-3": {
    status: "pending",
    note: DEFAULT_PENDING_NOTE,
  },
};

export function getGameStatAvailability(gameId: string): GameStatAvailability | undefined {
  return gameStatAvailability[gameId];
}

export function getStatAvailabilityLabel(status: StatAvailability) {
  if (status === "verified") return "Stats Verified";
  if (status === "partial") return "Partial Stats";
  if (status === "pending") return "Stats Pending";
  return "Stats Unavailable";
}
