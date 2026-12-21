import { normalizeLivePeriod } from "./live-period";

export type ScoreClockSource = {
  away: number | null;
  home: number | null;
  clock: string | null;
  period: string | null;
};

// null means untouched. An empty string is a deliberate clear. An operator
// can type a clock before editing the points or period, including the same
// time again. Only inherit the saved clock if the score AND period match.
function periodKey(value: string | null): string {
  const trimmed = value?.trim() ?? "";
  return normalizeLivePeriod(trimmed) ?? trimmed;
}
export function scoreClockValue(
  saved: ScoreClockSource, away: string, home: string, draft: string | null,
  period: string, status = "live",
): string {
  if (status !== "live" || normalizeLivePeriod(period) === "Halftime") return "";
  if (draft !== null) return draft;
  const unchanged = away !== "" && home !== "" &&
    Number(away) === saved.away && Number(home) === saved.home &&
    periodKey(period) === periodKey(saved.period);
  return unchanged ? saved.clock ?? "" : "";
}


// The server treats this as an assertion by an already authorized actor, not
// permission to write. Only an explicit edit may supply a new clock.
export type ClockIntent = "preserve" | "clear" | "set";

export function scoreClockIntent(draft: string | null, period: string, status = "live"): ClockIntent {
  if (status !== "live" || normalizeLivePeriod(period) === "Halftime") return "clear";
  if (draft === null) return "preserve";
  return draft.trim() ? "set" : "clear";
}

// Missing intent is deliberately NOT treated as explicit confirmation. It
// denotes a legacy form, which must use the conservative legacy RPC.
export function parseClockIntent(form: FormData): ClockIntent | null {
  if (!form.has("clock_intent")) return null;
  const value = form.get("clock_intent");
  if (value === "preserve" || value === "clear" || value === "set") return value;
  throw new Error("Invalid clock confirmation. Reopen the scoring form.");
}
