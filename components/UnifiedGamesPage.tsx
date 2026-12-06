import { getDynamicGamesSnapshot } from "@/lib/dynamic-games";
import { weeklyGameDto, weeklyCenters } from "@/lib/weekly-game-dto";
import { parseWeeklyParams } from "@/lib/unified-games";
import { createPublicReadClient, readPublicClaims } from "@/lib/supabase/server";
import { getCurrentUserFollowedSchoolSlugs } from "@/lib/followed-schools";
import { getScorekeeperCtaState } from "@/lib/scorekeeper-cta-server";
import Link from "next/link";
import { featuredRegionalFinals } from "@/lib/featured-regional-finals";
import WeeklyGamesExplorer from "@/components/WeeklyGamesExplorer";
import ScorekeeperCta from "@/components/ScorekeeperCta";
import HomeMembershipCta from "@/components/HomeMembershipCta";
import PickemPromo from "@/components/PickemPromo";
export default async function UnifiedGamesPage({
  searchParams,
  route = "/games",
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  route?: "/games" | "/scoreboard";
}) {
  const [snapshot, raw, cta, supabase] = await Promise.all([
    getDynamicGamesSnapshot(),
    searchParams,
    getScorekeeperCtaState(),
    createPublicReadClient(),
  ]);
  const { data: claims, error: authError } = await readPublicClaims();
  const userId = claims?.claims?.sub;
  let followedSlugs: string[] = [],
    followFailed = Boolean(authError);
  try {
    if (authError) throw new Error("Session unavailable");
    const follows = await getCurrentUserFollowedSchoolSlugs({ supabase, userId });
    followedSlugs = [...follows.schoolSlugs];
    followFailed = Boolean(follows.unavailable);
  } catch {
    followFailed = true;
  }
  const pendingIds: string[] = [];
  let pendingFailed = false;
  if (userId) {
    const { data, error } = await supabase
      .from("score_submissions")
      .select("game_id")
      .eq("submitted_by", userId)
      .eq("status", "pending").retry(false);
    pendingFailed = Boolean(error);
    for (const row of data ?? []) pendingIds.push(row.game_id);
  }
  const games = snapshot.games.map((g) => weeklyGameDto(g, snapshot.games)),
    now = new Date();
  return (
    <main className="weekly-page">
      <div className="weekly-container">
        {route === "/scoreboard" && Object.keys(raw).length === 0 && now >= new Date("2026-12-01T00:00:00-06:00") && now < new Date("2026-12-06T00:00:00-06:00") && <nav aria-label="Featured regional finals" className="mb-3 rounded-xl border border-white/15 p-3">
          <h2 className="font-bold">Featured regional finals</h2>
          <div className="flex flex-wrap gap-x-4">{featuredRegionalFinals.map(id => {
            const game = games.find(item => item.id === id);
            return game && <Link key={id} href={`/games/${id}`} className="inline-flex min-h-11 items-center text-sm underline">{game.awayTeam} vs. {game.homeTeam}</Link>;
          })}</div>
        </nav>}
        <WeeklyGamesExplorer
          games={games}
          route={route}
          explicitWeek={typeof raw.week === "string" && /^(all|\d{1,2})$/.test(raw.week)}
          initialParams={parseWeeklyParams(route === "/scoreboard" ? { ...raw, intent: "scores" } : raw, games, now)}
          centers={weeklyCenters()}
          followedSlugs={followedSlugs}
          pendingIds={pendingIds}
          signedIn={Boolean(userId)}
          followFailed={followFailed}
          pendingFailed={pendingFailed}
          scoreLoadStatus={snapshot.scoreLoadStatus}
          fetchedAt={now.toISOString()}
        />
        <ScorekeeperCta state={cta} prefetch={false} nearbyCompact />
        <HomeMembershipCta surface="scoreboard" nearbyCompact />
        <PickemPromo nearbyCompact />
      </div>
    </main>
  );
}
