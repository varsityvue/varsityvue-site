import type { Game } from "@/types/platform";

// November fixtures must continue to assert the exact historical catalog.
// Only restore the two metadata fields of the separately verified Dec. 17 kickoff.
export function beforeShinerFreerKickoff(game: Game): Game {
  if (game.id !== "2026-bi-district-2a-d1-iv-5") return game;
  const historical = { ...game, sourceLabel: "UIL-linked 2026 2A DI bracket; first-round final reviewed November 14, 2026; historical kickoff and venue unknown — https://www.uiltexas.org/football/playoff-brackets/2AD1" };
  delete historical.kickoff;
  return historical;
}
