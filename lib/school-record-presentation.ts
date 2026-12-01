import type { Standing } from "@/lib/standings";

type RecordState = Pick<Standing, "overallRecordKnown" | "districtWins" | "districtLosses">;

export function hasKnownStandingRecord(standing: RecordState) {
  return standing.overallRecordKnown || standing.districtWins > 0 || standing.districtLosses > 0;
}

export function formatOverallRecord(standing: Pick<Standing, "overallRecordKnown" | "overallWins" | "overallLosses"> | undefined) {
  return standing?.overallRecordKnown ? `${standing.overallWins}-${standing.overallLosses}` : "—";
}

export function formatDistrictRecord(standing: RecordState | undefined) {
  return standing && hasKnownStandingRecord(standing) ? `${standing.districtWins}-${standing.districtLosses}` : "—";
}

type SchoolRecord = Pick<Standing, "overallWins" | "overallLosses" | "overallRecordKnown" | "hasVerifiedSeasonBaseline">;

export function schoolHubRecord(standing: SchoolRecord | undefined) {
  const hasResults = standing && (standing.overallRecordKnown || standing.overallWins + standing.overallLosses > 0);
  return {
    label: standing?.hasVerifiedSeasonBaseline ? "Season record" : "Tracked games",
    value: hasResults ? `${standing.overallWins}-${standing.overallLosses}` : "—",
  };
}
