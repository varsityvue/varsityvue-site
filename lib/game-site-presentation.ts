import { formatOverallRecord } from "@/lib/school-record-presentation";
import type { Game } from "@/types/platform";
type Site = Pick<Game, "isNeutralSite" | "designatedSidesConfirmed">;
/** Storage order is not evidence of a designated home team. */
export function gameSiteLabel(game: Site, isHome: boolean): string {
  if (game.isNeutralSite === true) {
    if (game.designatedSidesConfirmed === true) return isHome ? "Designated home · Neutral site" : "Designated away · Neutral site";
    return "Neutral site";
  }
  if (game.designatedSidesConfirmed === false) return "Matchup";
  if (game.isNeutralSite === null) return isHome ? "Designated home" : "Designated away";
  return isHome ? "Home" : "Away";
}
export function gameOpponentPrefix(game: Site, isHome = false): string {
  return game.isNeutralSite === true || game.isNeutralSite === null || game.designatedSidesConfirmed === false || isHome ? "vs." : "at";
}

export function gameCenterTeamCaption(game: Game, isHome: boolean, standing: Parameters<typeof formatOverallRecord>[0]) {
  const record = standing?.overallRecordKnown ? formatOverallRecord(standing) : undefined;
  const side = game.gameType === "playoff"
    ? (game.designatedSidesConfirmed ? (isHome ? "Home" : "Away") : "")
    : gameSiteLabel(game, isHome);
  return side && side !== "Matchup" ? [side, record].filter(Boolean).join(" · ") : record;
}
