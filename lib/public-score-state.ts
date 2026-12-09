import type { Game } from "@/types/platform";

export type ScoreAttribution = {
  type: "reporter" | "owner-report" | "publisher" | "correction" | "outcome" | "verified" | "owner-confirmed" | "automated-final";
  username?: string;
};

export type PublicScoreState = {
  game_id: string;
  status: Game["status"];
  home_score: number | null;
  away_score: number | null;
  period: string | null;
  clock: string | null;
  verified: boolean;
  verified_at?: string | null;
  kickoff_override: string | null;
  result_type: Game["resultType"] | null;
  official_winner_school_slug: string | null;
  attribution_type?: string;
  attribution_username?: string | null;
};

const reserved = new Set(["varsityvue", "admin", "administrator", "moderator", "support", "official"]);
export function safeScoreUsername(value: unknown): string | undefined {
  return typeof value === "string" && /^[a-z0-9_]{3,30}$/.test(value) && !reserved.has(value)
    ? value : undefined;
}

// Explicit projection also drops unexpected fields if the remote payload changes.
export function projectPublicScoreState(row: PublicScoreState): PublicScoreState {
  return {
    game_id: row.game_id, status: row.status, home_score: row.home_score,
    away_score: row.away_score, period: row.period, clock: row.clock,
    verified_at: row.verified ? row.verified_at : null,
    verified: row.verified, kickoff_override: row.kickoff_override,
    result_type: row.result_type, official_winner_school_slug: row.official_winner_school_slug,
    attribution_type: row.attribution_type,
    attribution_username: safeScoreUsername(row.attribution_username) ?? null,
  };
}

export function getScoreAttribution(state: Pick<PublicScoreState, "verified" | "status" | "home_score" | "away_score" | "attribution_type" | "attribution_username">): ScoreAttribution | undefined {
  if (!state.verified) return undefined;
  switch (state.attribution_type) {
    case "reporter":
    case "owner-report":
      if ((state.status !== "live" && state.status !== "final") || typeof state.home_score !== "number" || typeof state.away_score !== "number") return undefined;
      return state.attribution_type === "owner-report" ? { type: "owner-report" } : { type: "reporter", username: safeScoreUsername(state.attribution_username) };
    case "publisher":
      return state.status === "live" && typeof state.home_score === "number" && typeof state.away_score === "number"
        ? { type: "publisher", username: safeScoreUsername(state.attribution_username) } : undefined;
    case "automated-final": return state.status === "final" && typeof state.home_score === "number" && typeof state.away_score === "number" ? { type: "automated-final" } : undefined;
    case "correction": return state.status === "live" || state.status === "final" ? { type: "correction" } : undefined;
    case "outcome": return state.status === "final" ? { type: "outcome" } : undefined;
    case "verified": return state.status === "final" ? { type: "verified" } : undefined;
    default: return undefined;
  }
}

export function scoreAttributionText(game: Pick<Game, "status" | "scoreAttribution">, detail = false): string | undefined {
  const attribution = game.scoreAttribution;
  if (!attribution || (game.status !== "live" && game.status !== "final")) return undefined;
  if (game.status === "final" && !detail && attribution.type !== "reporter" && attribution.type !== "owner-report") return undefined;
  if (detail && game.status === "final" && attribution.type === "automated-final") return "Final verified automatically by VarsityVue";
  if (attribution.type === "owner-report") return "Score reported by VarsityVue";
  if (attribution.type === "reporter") {
    const username = safeScoreUsername(attribution.username);
    if (username) return `Score reported by @${username}`;
    return game.status === "live" ? "Score reported by a contributor" : detail ? "Verified by VarsityVue" : undefined;
  }
  if (attribution.type === "publisher") {
    if (game.status !== "live") return undefined;
    const username = safeScoreUsername(attribution.username);
    return username ? `Updated by @${username}` : "Updated by VarsityVue contributor";
  }
  if (detail && game.status === "final" && attribution.type === "owner-confirmed") return "Owner-confirmed final";
  if (attribution.type === "correction") return "Corrected by VarsityVue";
  if (detail && game.status === "final" && attribution.type === "outcome") return "Outcome confirmed by VarsityVue";
  if (detail && game.status === "final" && attribution.type === "verified") return "Verified by VarsityVue";
  return undefined;
}
