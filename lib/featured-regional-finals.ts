import type { Game } from "@/types/platform";
import { stateSemifinalRegionPairs } from "@/data/statewide-playoff-brackets";

export const featuredRegionalFinals = [
  "2026-regional-final-4a-d1-iii-1",
  "2026-regional-final-2a-d2-ii-1",
  "2026-regional-final-2a-d1-ii-1",
];

export function pairedRegionalFinal(game: Game, games: readonly Game[]) {
  if (!featuredRegionalFinals.includes(game.id) || game.playoff?.round !== "Regional Final") return undefined;
  const regions = ["I", "II", "III", "IV"];
  const index = regions.indexOf(game.playoff.region ?? "");
  const pair = stateSemifinalRegionPairs.find(([a, b]) => a === index || b === index);
  if (!pair) return undefined;
  const region = regions[pair[0] === index ? pair[1] : pair[0]];
  const matches = games.filter(other => other.season === game.season && other.playoff?.round === "Regional Final"
    && other.playoff.division === game.playoff?.division && other.playoff.region === region);
  return matches.length === 1 ? matches[0] : undefined;
}
