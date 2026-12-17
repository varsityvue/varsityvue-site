import { competitionRank, coverageText, hasSeasonReport, playerCheckpointLabel } from "@/lib/season-reports";
import Link from "next/link";

import { getPlayerSeasonStats } from "@/lib/player-stats";
import { getFeaturedSchools } from "@/lib/schools";
import { compareOptionalStatsDescending, formatTouchdownDetail, sumVerifiedStats } from "@/lib/stat-values";
import { combineCategoryStates, isDefinitiveRanking } from "@/lib/stat-completeness";
import type { StatCompletenessDetail } from "@/data/game-stats";

type LeaderRow = {
  playerId: string;
  player: string;
  schoolSlug: string;
  source: string;
  value: number;
  detail: string;
  completeness: StatCompletenessDetail;
  valueSuffix?: string;
};

type LeaderCard = {
  title: string;
  statLabel: string;
  rows: LeaderRow[];
};

function number(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function touchdownDetail(player: ReturnType<typeof getPlayerSeasonStats>[number]) {
  const parts: string[] = [];
  if (player.passing.touchdowns !== undefined && player.passing.touchdowns > 0) parts.push(`${player.passing.touchdowns} PASS`);
  if (player.rushing.touchdowns !== undefined && player.rushing.touchdowns > 0) parts.push(`${player.rushing.touchdowns} RUSH`);
  if (player.receiving.touchdowns !== undefined && player.receiving.touchdowns > 0) parts.push(`${player.receiving.touchdowns} REC`);
  const incomplete: string[] = [];
  if (player.passing.touchdowns === undefined) incomplete.push("PASS");
  if (player.rushing.touchdowns === undefined) incomplete.push("RUSH");
  if (player.receiving.touchdowns === undefined) incomplete.push("REC");
  if (incomplete.length > 0) parts.push(`${incomplete.join("/")} TD INCOMPLETE`);
  return parts.join(" · ");
}

function coverageSummary(rows: LeaderRow[]) {
  const status = combineCategoryStates(rows.map((row) => row.completeness)).status;
  if (status === "complete") return "Verified stats on file";
  if (status === "partial") return "Verified stats on file · Partial coverage";
  if (status === "unavailable") return "Verified stats on file · Coverage unavailable";
  return "Verified stats on file · Coverage completeness unknown";
}

export default function AreaLeaders({ players: pool = getPlayerSeasonStats(2026) }: { players?: ReturnType<typeof getPlayerSeasonStats> } = {}) {
  const featuredSchools = getFeaturedSchools();
  const featuredSlugs = new Set(featuredSchools.map((school) => school.slug));
  const schoolNames = new Map(featuredSchools.map((school) => [school.slug, school.name]));
  const players = pool.filter((player) => featuredSlugs.has(player.schoolSlug));

  const passing: LeaderRow[] = players
    .filter((player) => player.passing.attempts > 0)
    .sort((a, b) => b.passing.yards - a.passing.yards || compareOptionalStatsDescending(a.passing.touchdowns, b.passing.touchdowns))
    .slice(0, 3)
    .map((player) => ({
      playerId: player.playerId,
      player: player.player,
      schoolSlug: player.schoolSlug,
      source: coverageText(player.completeness.passing, player, "passing"),
      value: player.passing.yards,
      detail: `${player.passing.completions}/${player.passing.attempts} · ${formatTouchdownDetail(player.passing.touchdowns)} · ${player.passing.interceptions ?? "—"} INT`,
      completeness: player.completeness.passing,
    }));

  const rushing: LeaderRow[] = players
    .filter((player) => player.rushing.attempts > 0)
    .sort((a, b) => b.rushing.yards - a.rushing.yards || compareOptionalStatsDescending(a.rushing.touchdowns, b.rushing.touchdowns))
    .slice(0, 3)
    .map((player) => ({
      playerId: player.playerId,
      player: player.player,
      schoolSlug: player.schoolSlug,
      source: coverageText(player.completeness.rushing, player, "rushing"),
      value: player.rushing.yards,
      detail: `${player.rushing.attempts} CAR · ${formatTouchdownDetail(player.rushing.touchdowns)}`,
      completeness: player.completeness.rushing,
    }));

  const receiving: LeaderRow[] = players
    .filter((player) => player.receiving.receptions > 0)
    .sort((a, b) => b.receiving.yards - a.receiving.yards || compareOptionalStatsDescending(a.receiving.touchdowns, b.receiving.touchdowns))
    .slice(0, 3)
    .map((player) => ({
      playerId: player.playerId,
      player: player.player,
      schoolSlug: player.schoolSlug,
      source: coverageText(player.completeness.receiving, player, "receiving"),
      value: player.receiving.yards,
      detail: `${player.receiving.receptions} REC · ${formatTouchdownDetail(player.receiving.touchdowns)}`,
      completeness: player.completeness.receiving,
    }));

  // Only combine matching periods. A missing category is not a reported zero.
  const allPurpose: LeaderRow[] = players
    .filter(p => !hasSeasonReport(p) || (p.completeness.rushing.seasonReport && p.completeness.receiving.seasonReport))
    .map((player) => ({
      player,
      yards: player.rushing.yards + player.receiving.yards,
    }))
    .filter(({ yards }) => yards > 0)
    .sort((a, b) => b.yards - a.yards || b.player.rushing.yards - a.player.rushing.yards)
    .slice(0, 3)
    .map(({ player, yards }) => ({
      playerId: player.playerId,
      player: player.player,
      schoolSlug: player.schoolSlug,
      source: hasSeasonReport(player) ? (playerCheckpointLabel(player) ?? "Season") : `${player.gamesRecorded} logs`,
      value: yards,
      detail: `${number(player.rushing.yards)} RUSH · ${number(player.receiving.yards)} REC`,
      completeness: combineCategoryStates([player.completeness.rushing, player.completeness.receiving]),
    }));

  const totalTouchdowns: LeaderRow[] = players
    .map(p => {
      if (!hasSeasonReport(p)) return p;
      // A missing season category makes the verified TD sum a lower bound.
      return {
        ...p,
        passing: p.completeness.passing.seasonReport ? p.passing : { ...p.passing, touchdowns: undefined },
        rushing: p.completeness.rushing.seasonReport ? p.rushing : { ...p.rushing, touchdowns: undefined },
        receiving: p.completeness.receiving.seasonReport ? p.receiving : { ...p.receiving, touchdowns: undefined },
      };
    })
    .map((player) => ({
      player,
      touchdownTotal: sumVerifiedStats([
        player.passing.touchdowns,
        player.rushing.touchdowns,
        player.receiving.touchdowns,
      ]),
    }))
    .filter((entry) => entry.touchdownTotal.value !== undefined && entry.touchdownTotal.value > 0)
    .sort(
      (a, b) =>
        (b.touchdownTotal.value ?? 0) - (a.touchdownTotal.value ?? 0) ||
        b.player.passing.yards + b.player.rushing.yards + b.player.receiving.yards -
          (a.player.passing.yards + a.player.rushing.yards + a.player.receiving.yards)
    )
    .slice(0, 3)
    .map(({ player, touchdownTotal }) => ({
      playerId: player.playerId,
      player: player.player,
      schoolSlug: player.schoolSlug,
      source: hasSeasonReport(player) ? (playerCheckpointLabel(player) ?? "Season") : `${player.gamesRecorded} logs`,
      value: touchdownTotal.value ?? 0,
      valueSuffix: touchdownTotal.complete ? undefined : "+",
      detail: touchdownDetail(player),
      completeness: touchdownTotal.complete ? combineCategoryStates([player.completeness.passing, player.completeness.rushing, player.completeness.receiving]) : { status: "partial" as const },
    }));

  const cards: LeaderCard[] = [
    { title: "Passing", statLabel: "YDS", rows: passing },
    { title: "Receiving", statLabel: "YDS", rows: receiving },
    { title: "Rushing", statLabel: "YDS", rows: rushing },
    { title: "All-Purpose", statLabel: "YDS", rows: allPurpose },
    { title: "Total TDs", statLabel: "TD", rows: totalTouchdowns },
  ];

  return (
    <section className="px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
      <div className="mx-auto max-w-[1440px] rounded-[1.4rem] border border-white/10 bg-white/[0.04] p-3.5 shadow-2xl sm:rounded-[2rem] sm:p-6 md:p-8">
        <div className="flex flex-col gap-2.5 sm:gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.22em] text-white/45 sm:text-xs sm:tracking-[0.3em]">
              2026 Stat Leaders
            </p>
            <h2 className="mt-1.5 text-[1.65rem] font-black leading-[1.05] text-white sm:mt-2 sm:text-3xl md:text-4xl">
              Area Leaders
            </h2>
            <p className="mt-1.5 max-w-3xl text-xs leading-5 text-white/50 sm:mt-2 sm:text-sm sm:leading-6">
              Top performers from verified statistics currently on file.
            </p>
          </div>
          <Link href="/stats" className="w-fit rounded-full border border-white/10 bg-black/35 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-white/45 transition hover:bg-white/10 hover:text-white sm:px-3 sm:py-1.5 sm:text-xs sm:tracking-[0.16em]">
            View Full Leaders →
          </Link>
        </div>

        <div className="mt-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-2 pr-4 sm:mt-6 sm:gap-4 xl:grid xl:grid-cols-5 xl:overflow-visible xl:pb-0 xl:pr-0">
          {cards.map((card) => {
            const definitiveRanking = isDefinitiveRanking(card.rows);
            const coverage = coverageSummary(card.rows);
            return (
            <div key={card.title} className="min-w-[82%] snap-start overflow-hidden rounded-[1.15rem] border border-white/10 bg-black/35 sm:min-w-[46%] sm:rounded-[1.5rem] xl:min-w-0">
              <div className="border-b border-white/10 bg-[linear-gradient(135deg,rgba(139,16,32,0.24),rgba(255,255,255,0.03))] px-3.5 py-2.5 sm:px-5 sm:py-4">
                <h3 className="text-sm font-black uppercase tracking-tight text-white sm:text-lg">
                  {card.title}
                </h3>
                <p className="mt-1 text-[8px] font-bold leading-3 text-white/40 sm:text-[10px] sm:leading-4">
                  {coverage}
                </p>
              </div>

              <div className="divide-y divide-white/10">
                {card.rows.map((row, index) => (
                  <div key={`${card.title}-${row.playerId}`} className="grid grid-cols-[22px_1fr_auto] items-center gap-2 px-3 py-2.5 sm:grid-cols-[28px_1fr_auto] sm:gap-3 sm:px-4 sm:py-4">
                    <span className="text-sm font-black text-white/25 sm:text-lg">{definitiveRanking ? competitionRank(card.rows, index, entry => entry.value) : "•"}</span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-black text-white sm:text-sm">{row.player}</p>
                      <Link
                        href={`/schools/${row.schoolSlug}`}
                        className="mt-0.5 block truncate text-[8px] font-black uppercase tracking-[0.1em] text-white/40 transition hover:text-white/70 sm:text-[10px] sm:tracking-[0.14em]"
                      >
                        {schoolNames.get(row.schoolSlug) ?? row.schoolSlug} · {row.source}
                      </Link>
                      <p className="mt-0.5 truncate text-[8px] font-semibold uppercase tracking-[0.05em] text-white/30 sm:mt-1 sm:text-[10px] sm:tracking-[0.08em]">
                        {row.detail}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-black text-white sm:text-xl">{number(row.value)}{row.valueSuffix}</p>
                      <p className="text-[7px] font-black uppercase tracking-[0.12em] text-white/30 sm:text-[9px] sm:tracking-[0.16em]">
                        {card.statLabel}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )})}
        </div>
      </div>
    </section>
  );
}
