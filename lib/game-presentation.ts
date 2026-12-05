import type { Game } from "@/types/platform";

export type GamePresentationKind =
  | "scheduled"
  | "kickoff_window"
  | "awaiting_score_update"
  | "verified_live"
  | "awaiting_verification"
  | "verified_final"
  | "postponed"
  | "cancelled"
  | "verified_exceptional";

export type GamePresentation = {
  kind: GamePresentationKind;
  label: string;
  freshness?: "fresh" | "pending" | "stale";
  authoritativeLive: boolean;
  authoritativeScore: boolean;
  showScore: boolean;
};

const KICKOFF_WINDOW_MS = 4 * 60 * 60 * 1000;
const CENTRAL_TIME_ZONE = "America/Chicago";

export const LIVE_PENDING_MS = 60 * 60_000;
export const LIVE_STALE_MS = 120 * 60_000;

export function liveFreshness(verifiedAt: string | undefined, now: number) {
  // Require an absolute instant. A missing offset otherwise uses the device's timezone.
  const timestamp = verifiedAt && /T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(verifiedAt) ? Date.parse(verifiedAt) : NaN;
  const age = now - timestamp;
  if (!Number.isFinite(age) || age < 0 || age >= LIVE_STALE_MS) return "stale";
  return age >= LIVE_PENDING_MS ? "pending" : "fresh";
}

type VerifiedUpdate = Pick<Game, "status" | "publicScoreVerified" | "scoreVerifiedAt">;

// An older replica response cannot reopen a reviewed final or rewind a newer LIVE score.
export function supersededLiveUpdate(current: VerifiedUpdate, incoming: VerifiedUpdate) {
  if (incoming.status !== "live" || !current.publicScoreVerified) return false;
  if (current.status === "final") return true;
  if (current.status !== "live") return false;
  if (!incoming.publicScoreVerified) return true;
  const previous = Date.parse(current.scoreVerifiedAt ?? "");
  const next = Date.parse(incoming.scoreVerifiedAt ?? "");
  return Number.isFinite(previous) && (!Number.isFinite(next) || next < previous);
}

export function nextFreshnessDeadline(games: readonly Game[], now: number) {
  let next = Infinity;
  for (const game of games) {
    if (game.status !== "live" || !game.publicScoreVerified || !game.scoreVerifiedAt) continue;
    const freshness = liveFreshness(game.scoreVerifiedAt, now);
    if (freshness === "stale") continue;
    const elapsedLimit = freshness === "fresh" ? LIVE_PENDING_MS : LIVE_STALE_MS;
    next = Math.min(next, Date.parse(game.scoreVerifiedAt) + elapsedLimit);
  }
  return Number.isFinite(next) ? next : null;
}

function exactKickoffTimestamp(game: Pick<Game, "kickoff">): number | null {
  if (!game.kickoff?.includes("T")) return null;
  const timestamp = new Date(game.kickoff).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

function centralDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: CENTRAL_TIME_ZONE,
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return year && month && day ? `${year}-${month}-${day}` : "";
}

function hasNumericScore(game: Pick<Game, "homeScore" | "awayScore" | "score">) {
  const home = game.homeScore ?? game.score?.home;
  const away = game.awayScore ?? game.score?.away;
  return typeof home === "number" && typeof away === "number";
}

function isExceptionalFinal(game: Pick<Game, "resultType">) {
  return game.resultType === "forfeit" || game.resultType === "no_contest";
}

export function getGamePresentation(game: Game, now = new Date()): GamePresentation {
  if (game.status === "postponed") {
    return { kind: "postponed", label: "Postponed", authoritativeLive: false, authoritativeScore: false, showScore: false };
  }
  if (game.status === "cancelled") {
    return { kind: "cancelled", label: "Cancelled", authoritativeLive: false, authoritativeScore: false, showScore: false };
  }
  if (game.status === "final" && game.gameType === "playoff" && game.publicScoreVerified !== true) {
    return { kind: "awaiting_verification", label: "Result awaiting verification", authoritativeLive: false, authoritativeScore: false, showScore: false };
  }
  if (game.status === "final") {
    const exceptional = isExceptionalFinal(game);
    const score = hasNumericScore(game);
    return {
      kind: exceptional ? "verified_exceptional" : "verified_final",
      label: exceptional ? "FINAL · verified outcome" : "FINAL · verified",
      authoritativeLive: false,
      authoritativeScore: score && !exceptional,
      showScore: score && !exceptional,
    };
  }

  const score = hasNumericScore(game);
  if (game.status === "live" && game.publicScoreVerified === true) {
    const freshness = liveFreshness(game.scoreVerifiedAt, now.getTime());
    return {
      freshness,
      kind: freshness === "stale" ? "awaiting_score_update" : "verified_live",
      label: freshness === "stale" ? "Awaiting score update" : freshness === "pending" ? "LIVE · Update pending" : score ? "LIVE · verified score" : "LIVE · verified status",
      authoritativeLive: freshness !== "stale",
      authoritativeScore: score,
      showScore: score,
    };
  }

  const exactKickoff = exactKickoffTimestamp(game);
  if (exactKickoff !== null) {
    const elapsed = now.getTime() - exactKickoff;
    if (elapsed < 0) {
      return {
        kind: "scheduled",
        label: "Upcoming",
        authoritativeLive: false,
        authoritativeScore: false,
        showScore: false,
      };
    }
    if (elapsed <= KICKOFF_WINDOW_MS) {
      return {
        kind: "kickoff_window",
        label: "Kickoff window · live score unavailable",
        authoritativeLive: false,
        authoritativeScore: false,
        showScore: false,
      };
    }
    if (elapsed > KICKOFF_WINDOW_MS || game.status === "scheduled") {
      return {
        kind: "awaiting_verification",
        label: "Result awaiting verification",
        authoritativeLive: false,
        authoritativeScore: false,
        showScore: false,
      };
    }
  }

  if (game.kickoff && !game.kickoff.includes("T")) {
    const today = centralDateKey(now);
    if (today && game.kickoff < today) {
      return {
        kind: "awaiting_verification",
        label: "Result awaiting verification",
        authoritativeLive: false,
        authoritativeScore: false,
        showScore: false,
      };
    }
    return {
      kind: "scheduled",
      label: "Upcoming",
      authoritativeLive: false,
      authoritativeScore: false,
      showScore: false,
    };
  }

  if (game.status === "scheduled") {
    return {
      kind: "awaiting_verification",
      label: "Result awaiting verification",
      authoritativeLive: false,
      authoritativeScore: false,
      showScore: false,
    };
  }

  return {
    kind: "scheduled",
    label: "Upcoming",
    authoritativeLive: false,
    authoritativeScore: false,
    showScore: false,
  };
}

export function isVerifiedLiveGame(game: Game, now = new Date()) {
  return getGamePresentation(game, now).kind === "verified_live";
}
