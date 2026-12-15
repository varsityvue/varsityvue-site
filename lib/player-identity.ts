import type { SeasonReport } from "@/data/season-reports";

export function normalizePlayerName(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getPlayerId(schoolSlug: string, player: string, season: number) {
  return `${schoolSlug}-${normalizePlayerName(player)}-${season}`;
}

// Preserve legacy routes. Resolve only with a reviewed 2026 report
// for the exact player and category. No fuzzy matching of names, initials or numbers.
export function seasonAlias(playerId: string, season: number, reports: readonly SeasonReport[]) {
  if (season !== 2026) return undefined;
  if (playerId === "stamford-cason-whitfield-2026") {
    // Owner checked Stamford's only Whitfield, #2.
    const report = reports.find(r => r.season === season && r.schoolSlug === "stamford");
    return report?.players.find(p => p.playerId === "stamford-c-nai-whitfield-2026" &&
      p.player === "C'nai Whitfield" && p.receiving !== undefined);
  }
  if (playerId === "cisco-jayen-brackeen-2026") {
    // The managed roster spells #30 Jayen. The season roster and individual profile use Javen.
    const report = reports.find(r => r.season === season && r.schoolSlug === "cisco");
    return report?.players.find(p => p.playerId === "cisco-javen-brackeen-2026" &&
      p.player === "Javen Brackeen" && p.rushing !== undefined);
  }
  if (playerId === "comanche-k-keeter-2026") {
    // Roster #11 and Kye's 26 receiving yards against Clyde identify the abbreviated row.
    const report = reports.find(r => r.season === season && r.schoolSlug === "comanche");
    return report?.players.find(p => p.playerId === "comanche-kye-keeter-2026" &&
      p.player === "Kye Keeter" && p.receiving !== undefined);
  }
}
