import type { Game } from "@/types/platform";
import { nextFreshnessDeadline } from "@/lib/game-presentation";
import ScoreFreshnessRefresh from "./ScoreFreshnessRefresh";

export default function ScoreFreshnessBoundary({ games }: { games: readonly Game[] }) {
  const now = new Date().getTime();
  const next = nextFreshnessDeadline(games, now);
  return next === null ? null : <ScoreFreshnessRefresh delay={next - now} />;
}
