import ScoreFreshnessBoundary from "@/components/ScoreFreshnessBoundary";
import { Archive, Activity, ListOrdered, ChartNoAxesCombined, Tv, Radio, ChevronRight } from "lucide-react";
import { formatPlayoffKickoff, getPlayoffSchedule } from "@/lib/playoffs";
import type { Metadata } from "next";
import Link from "next/link";
import { featureDestination, getActiveHomepageFeature } from "@/lib/homepage-feature";
import HomeEditorialSpotlight from "@/components/HomeEditorialSpotlight";

import { getSchools, getSchoolBySlug } from "@/lib/schools";
import { getScoreboardGames, type DynamicScoreState } from "@/lib/scoreboard";
import { getDynamicGames } from "@/lib/dynamic-games";
import { getVisibleGamePreview } from "@/data/game-previews";
import { getPublishedGamePreview } from "@/lib/articles";
import { getStandingForSchoolFromGames } from "@/lib/standings";
import HomeMembershipCta from "@/components/HomeMembershipCta";
import ScoreStrip from "@/components/ScoreStrip";
import SchoolSearch from "../components/SchoolSearch";
import FeaturedSchoolSpotlight from "@/components/PilotSchoolSpotlight";
import FeaturedMatchups from "@/components/FeaturedMatchups";
import FeaturedCoverage from "@/components/FeaturedCoverage";
import ProgramLogo from "@/components/ProgramLogo";
import YourTeams from "@/components/YourTeams";
import { getCurrentUserFollowedSchoolSlugs } from "@/lib/followed-schools";
import { orderFollowedSchoolsForHome } from "@/lib/follow-personalization";

const homeTitle = "VarsityVue | Texas High School Football Scores & Coverage";
const homeDescription =
  "Texas high school football scores, schedules, standings, school hubs, matchup pages, player statistics, and local coverage on VarsityVue.";

export const metadata: Metadata = {
  title: { absolute: homeTitle },
  description: homeDescription,
  alternates: { canonical: "/" },
  openGraph: {
    title: homeTitle,
    description: homeDescription,
    url: "https://varsityvue.com",
    type: "website",
    images: [{
      url: "/opengraph-image",
      width: 1200,
      height: 630,
      alt: "VarsityVue Texas high school football scores, stats, school hubs, and local coverage",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: homeTitle,
    description: homeDescription,
    images: ["/opengraph-image"],
  },
};

function parseGameDate(kickoff?: string) {
  if (!kickoff) return null;
  if (!kickoff.includes("T")) {
    const [year, month, day] = kickoff.split("-").map(Number);
    const parsedDate = new Date(Date.UTC(year, month - 1, day, 12));
    return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
  }
  const parsedDate = new Date(kickoff);
  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
}

function formatGameDate(kickoff?: string) {
  const parsedDate = parseGameDate(kickoff);
  if (!parsedDate) return "—";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "America/Chicago",
  }).format(parsedDate);
}

function formatGameTime(kickoff?: string) {
  if (!kickoff || !kickoff.includes("T")) return "—";
  const parsedDate = parseGameDate(kickoff);
  if (!parsedDate) return "—";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Chicago",
  }).format(parsedDate);
}

function formatGameDateTime(kickoff?: string) {
  const date = formatGameDate(kickoff);
  const time = formatGameTime(kickoff);
  if (date === "—") return "Schedule TBD";
  if (time === "—") return date;
  return `${date} · ${time}`;
}

function getMatchupTeamNameSize(teamNames: string[]) {
  const longestNameLength = Math.max(...teamNames.map((teamName) => teamName.length));

  if (longestNameLength >= 16) return "text-xs sm:text-2xl lg:text-3xl xl:text-4xl";
  if (longestNameLength >= 11) return "text-sm sm:text-3xl lg:text-3xl xl:text-4xl";
  if (longestNameLength >= 8) return "text-base sm:text-3xl lg:text-4xl xl:text-4xl";
  return "text-lg sm:text-4xl lg:text-5xl xl:text-6xl";
}

export default async function Home() {
  const schools = getSchools();
  const [dynamicGames, followState, feature] = await Promise.all([
    getDynamicGames(),
    getCurrentUserFollowedSchoolSlugs(),
    getActiveHomepageFeature(),
  ]);
  const upcomingPlayoffs = getPlayoffSchedule(dynamicGames)
    .filter(({ presentation }) => presentation.kind === "scheduled")
    .slice(0, 3);
  const followedTeams = followState.schoolSlugs.size
    ? orderFollowedSchoolsForHome(schools, dynamicGames.filter((game) => game.gameType !== "bye" && game.gameType !== "scrimmage"), followState.schoolSlugs, followState.loadedAt)
    : [];
  const dynamicState = new Map(
    dynamicGames
      .filter((game) => game.publicScoreVerified === true)
      .map((game): [string, DynamicScoreState] => [game.id, {
        game_id: game.id,
        status: game.status,
        home_score: game.homeScore ?? null,
        away_score: game.awayScore ?? null,
        period: game.score?.period ?? null,
        clock: game.score?.clock ?? null,
        verified: true,
        verified_at: game.scoreVerifiedAt,
        kickoff_override: game.kickoff ?? null,
        result_type: game.resultType ?? null,
        official_winner_school_slug: game.officialWinnerSchoolSlug ?? null,
      }]),
  );

  // During the postseason, retire the regular-season hero without mutating
  // the production editorial-feature record. Preserve historical game pages.
  const playoffFeature = {
    id: -1,
    season: 2026,
    week: 12,
    feature_type: "playoff_preview" as const,
    eyebrow: "2026 Texas High School Football",
    headline: "Playoff Central",
    description: "The regular season is over. Follow postseason matchups, schedules and results for VarsityVue schools on the road to state.",
    image_path: null,
    article_slug: null,
    destination_path: "/playoffs",
    cta_label: "Explore Playoffs",
    game_id: null,
    active: true,
  };
  const month = Number(new Intl.DateTimeFormat("en-US", { month: "numeric", timeZone: "America/Chicago" }).format(new Date()));
  const year = Number(new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: "America/Chicago" }).format(new Date()));
  const offseason = month >= 1 && month <= 7;
  const fallbackFeature = offseason ? {
    ...playoffFeature, season: year, feature_type: "general_feature" as const,
    eyebrow: "VarsityVue Legacy", headline: "Every program has a story.",
    description: "Explore documented program history, school hubs and past results.",
    destination_path: "/legacy", cta_label: "Explore Legacy",
  } : {
    ...playoffFeature, season: year, feature_type: "general_feature" as const,
    eyebrow: "Texas High School Football", headline: "Your Friday night companion.",
    description: "Find your team, follow the scores and explore local coverage.",
    destination_path: "/schools", cta_label: "Explore Schools",
  };
  const inPlayoffs = month >= 11 && getPlayoffSchedule(dynamicGames).some(({ game, presentation }) => game.season === year && ["scheduled", "verified_live", "kickoff_window"].includes(presentation.kind));
  const activeFeature = feature?.active && feature.season === year && !offseason && (!inPlayoffs || feature.feature_type !== "game_of_the_week") && (feature.feature_type !== "playoff_preview" || inPlayoffs)
    ? feature : inPlayoffs ? playoffFeature : fallbackFeature;

  const featuredGame = activeFeature.feature_type === "game_of_the_week" && feature
    ? getScoreboardGames(dynamicState).find((game) => game.id === feature.game_id)
    : undefined;
  const featuredArticle = featuredGame ? getPublishedGamePreview(featuredGame.id) : undefined;
  // Owner-confirmed Week 10 DCTF rankings; tied to this matchup, not global team data.
  const featuredRankings = featuredGame?.id === "goldthwaite-at-stamford-2026-week-10"
    ? { away: 6, home: 10 }
    : undefined;
  const featureHref = activeFeature === playoffFeature ? "/playoffs" : activeFeature === fallbackFeature ? fallbackFeature.destination_path : featuredArticle && activeFeature.feature_type === "game_of_the_week" ? `/coverage/${featuredArticle.slug}` : featureDestination(activeFeature);
  const featuredPreview = featuredGame ? getVisibleGamePreview(featuredGame) : undefined;

  const featuredHomeSchool = featuredGame?.homeSchoolSlug
    ? getSchoolBySlug(featuredGame.homeSchoolSlug)
    : undefined;
  const featuredAwaySchool = featuredGame?.awaySchoolSlug
    ? getSchoolBySlug(featuredGame.awaySchoolSlug)
    : undefined;
  const featuredHomeStanding = featuredGame?.homeSchoolSlug
    ? getStandingForSchoolFromGames(featuredGame.homeSchoolSlug, dynamicGames)
    : undefined;
  const featuredAwayStanding = featuredGame?.awaySchoolSlug
    ? getStandingForSchoolFromGames(featuredGame.awaySchoolSlug, dynamicGames)
    : undefined;

  const awayScore = featuredGame?.awayScore ?? featuredGame?.score?.away;
  const homeScore = featuredGame?.homeScore ?? featuredGame?.score?.home;
  const featuredGameFinal = featuredGame?.status === "final";
  const hasFeaturedFinalScore = featuredGameFinal && awayScore !== undefined && homeScore !== undefined;
  const awayResult = hasFeaturedFinalScore
    ? awayScore > homeScore ? "W" : awayScore < homeScore ? "L" : undefined
    : undefined;
  const homeResult = hasFeaturedFinalScore
    ? homeScore > awayScore ? "W" : homeScore < awayScore ? "L" : undefined
    : undefined;
  const featuredTeamNameSize = featuredGame
    ? getMatchupTeamNameSize([
        featuredGame.awayTeam ?? "Away",
        featuredGame.homeTeam ?? "Home",
      ])
    : "";

  return (
    <main className="min-h-screen bg-[var(--vv-bg)] text-white">
      <ScoreFreshnessBoundary games={dynamicGames} />
      <h1 className="sr-only">Texas High School Football Scores, Schedules, Standings and Local Coverage</h1>

      <section className="px-4 pt-4 sm:px-6 lg:px-8"><div className="mx-auto max-w-[1440px]"><SchoolSearch schools={schools} compact /></div></section>
      {followState.unavailable && <p role="status" className="px-4 py-2 text-center text-xs text-white/60">Your followed teams are temporarily unavailable.</p>}
      {!followState.unavailable && followState.isAuthenticated && (followedTeams.length > 0
        ? <YourTeams teams={followedTeams} />
        : <section className="border-b border-white/10 bg-[#090909] px-4 py-4 text-white sm:px-6 lg:px-8"><div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3"><p className="text-sm text-white/70">Follow your teams to see their games and coverage first.</p><Link href="/schools" className="rounded-full border border-white/20 px-4 py-2.5 text-xs font-black text-white hover:bg-white/10">Browse Schools →</Link></div></section>)}
      <ScoreStrip />
      <section className="border-b border-white/10 bg-[linear-gradient(120deg,#050505_0%,#090909_52%,#000_100%)] px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        <div className="mx-auto max-w-[1440px]">
          <div className="relative overflow-hidden rounded-[1.6rem] border border-white/10 bg-[#080808] shadow-2xl sm:rounded-[2rem]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(139,16,32,0.18),transparent_34%),linear-gradient(115deg,rgba(0,0,0,0.98),rgba(0,0,0,0.82)_55%,rgba(0,0,0,0.96))]" />
            <div className="relative z-10 p-3.5 sm:p-7 lg:p-9">
              <div className={activeFeature.feature_type === "playoff_preview" ? "hidden" : "flex justify-center"}>
                <p className="inline-flex items-center justify-center rounded-full border border-white/15 bg-black/50 px-3 py-1.5 text-center text-[10px] font-black uppercase tracking-[0.18em] text-white/75 sm:px-4 sm:py-2 sm:text-xs sm:tracking-[0.22em]">{activeFeature.eyebrow}</p>
              </div>

              {activeFeature.active && activeFeature.feature_type !== "game_of_the_week" ? (
                <HomeEditorialSpotlight feature={activeFeature} href={featureHref} />
              ) : featuredGame ? (
                <>
                  <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:mt-6 sm:gap-4">
                    <HeroTeam school={featuredAwaySchool} team={featuredGame.awayTeam ?? "Away"} standing={featuredAwayStanding} align="left" rank={featuredRankings?.away} result={awayResult} teamNameSize={featuredTeamNameSize} />
                    <div className="flex min-w-[54px] flex-col items-center justify-center py-1 sm:min-w-[90px] sm:py-2 md:px-4">
                      {featuredGameFinal && awayScore !== undefined && homeScore !== undefined ? (
                        <>
                          <p className="text-[9px] font-black uppercase tracking-[0.24em] text-white/40 sm:text-[10px] sm:tracking-[0.3em]">Final</p>
                          <div className="mt-1 flex items-center gap-1.5 sm:mt-2 sm:gap-3">
                            <span className="text-3xl font-black leading-none text-white sm:text-5xl md:text-6xl">{awayScore}</span>
                            <span className="text-lg font-black text-white/25 sm:text-2xl">—</span>
                            <span className="text-3xl font-black leading-none text-white sm:text-5xl md:text-6xl">{homeScore}</span>
                          </div>
                        </>
                      ) : (
                        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-white/35 sm:text-sm sm:tracking-[0.3em]">VS</p>
                      )}
                    </div>
                    <HeroTeam school={featuredHomeSchool} team={featuredGame.homeTeam ?? "Home"} standing={featuredHomeStanding} align="right" rank={featuredRankings?.home} result={homeResult} teamNameSize={featuredTeamNameSize} />
                  </div>

                  <div className="mt-4 text-center sm:mt-6">
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/45 sm:text-xs sm:tracking-[0.22em]">
                      {featuredGame.week !== undefined ? `Week ${featuredGame.week} · ` : ""}
                      {featuredGame.districtGame ? "District Game" : "Non-District"}
                    </p>
                    <p className="mt-1.5 text-base font-black text-white sm:mt-3 sm:text-xl">{formatGameDateTime(featuredGame.kickoff)}</p>
                    {featuredGame.venue && (
                      <p className="mt-0.5 text-[11px] font-semibold text-white/50 sm:mt-1.5 sm:text-sm">{featuredGame.venue}</p>
                    )}
                  </div>

                  <div className="mx-auto mt-4 max-w-3xl text-center sm:mt-6">
                    <h2 className="text-lg font-black leading-tight text-white sm:text-2xl md:text-3xl">
                      {feature?.headline || (featuredGameFinal
                        ? featuredGame.week !== undefined
                          ? `Week ${featuredGame.week} final is on the board.`
                          : "The final is on the board."
                        : featuredPreview?.title ?? (featuredGame.week !== undefined
                            ? `Week ${featuredGame.week} takes center stage.`
                            : "This matchup takes center stage."))}
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-2xl text-[11px] leading-[1.45] text-white/55 sm:mt-2 sm:text-sm sm:leading-6">
                      {feature?.description ?? (featuredGameFinal
                        ? "The verified final is posted. Visit the matchup center for the result and program links."
                        : featuredPreview?.excerpt ?? `${featuredGame.awayTeam} and ${featuredGame.homeTeam} meet in one of VarsityVue's featured matchups of the week.`)}
                    </p>
                  </div>

                  {featureHref && <div className="mt-4 flex justify-center sm:mt-6">
                    <Link href={featureHref} className="rounded-full bg-white px-5 py-2 text-center text-[10px] font-black uppercase tracking-[0.14em] text-black transition hover:bg-white/85 sm:px-6 sm:py-3 sm:text-xs sm:tracking-[0.16em]">
                      {featuredArticle ? "Read Article" : feature?.cta_label ?? (featuredGameFinal ? "View Final Result" : "View Game of the Week")}
                    </Link>
                  </div>}
                </>
              ) : (
                <div className="py-6 text-center sm:py-8">
                  <h2 className="text-4xl font-black uppercase leading-[0.9] tracking-tight text-white sm:text-7xl">The Game, Seen Smarter</h2>
                  <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-white/65 sm:mt-5 sm:text-lg sm:leading-8">
                    Texas high school football hubs, verified scores, schedules, district standings, player stats, and local coverage.
                  </p>
                </div>
              )}
            </div>
          </div>

          {upcomingPlayoffs.length > 0 && (
            <section className="mt-4 rounded-2xl border border-white/15 bg-white/[0.04] p-4" aria-labelledby="home-playoff-schedule">
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <h2 id="home-playoff-schedule" className="text-lg font-black">Next playoff games</h2>
                <Link href="/playoffs#schedule" className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4">Full playoff schedule →</Link>
              </div>
              <ul className="grid gap-2 sm:grid-cols-3">
                {upcomingPlayoffs.map(({ game }) => (
                  <li key={game.id}>
                    <Link href={`/games/${game.id}`} className="block rounded-xl border border-white/10 p-3 hover:bg-white/10 focus-visible:outline-2">
                      <span className="block text-xs text-white/70">{formatPlayoffKickoff(game.kickoff)}</span>
                      {([{slug: game.awaySchoolSlug, name: game.awayTeam}, {slug: game.homeSchoolSlug, name: game.homeTeam}]).map((team, index) => {
                        const school = team.slug ? getSchoolBySlug(team.slug) : undefined;
                        return <div key={index} className="mt-2 flex min-w-0 items-center gap-2">{school && <ProgramLogo school={school} size="xs" className="!h-9 !w-9 !rounded-lg !p-1 !shadow-none" />}<span className="min-w-0 flex-1 text-sm font-bold">{team.name ?? "Opponent TBD"}</span></div>;
                      })}
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2 text-xs text-white/70">
                        {(game.mediaLinks ?? []).some(link => link.type === "stream" || link.type === "tv") && <span className="inline-flex items-center gap-1"><Tv size={15} aria-hidden="true" />Video</span>}
                        {(game.mediaLinks ?? []).some(link => link.type === "radio") && <span className="inline-flex items-center gap-1"><Radio size={15} aria-hidden="true" />Radio</span>}
                        <span className="ml-auto inline-flex items-center gap-1 font-bold text-white">Game Center <ChevronRight size={15} aria-hidden="true" /></span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="Explore VarsityVue">
            {[
              { title: "Scoreboard", detail: "Latest results", href: "/games?intent=scores", Icon: Activity },
              { title: "District Standings", detail: "Browse all districts", href: "/districts", Icon: ListOrdered },
              { title: "Statistics", detail: "Player stats", href: "/stats", Icon: ChartNoAxesCombined },
              { title: "Legacy & Archives", detail: "Program history", href: "/legacy", Icon: Archive },
            ].map(({ title, detail, href, Icon }) => <Link key={href} href={href} className="flex min-h-20 min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.045] p-3 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white">
              <Icon size={20} aria-hidden="true" className="shrink-0 text-white/75" /><div className="min-w-0"><h2 className="text-xs font-black leading-tight sm:text-sm">{title}</h2><p className="mt-1 text-[10px] text-white/60">{detail}</p></div>
            </Link>)}
          </section>
          <Link href="/games#all-matchups" className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-white/80 underline underline-offset-4">Browse full season schedule →</Link>


        </div>
      </section>

      <FeaturedSchoolSpotlight />
      {upcomingPlayoffs.length === 0 && <FeaturedMatchups />}
      <FeaturedCoverage />
      <HomeMembershipCta />
      <section className="border-t border-white/10 bg-[#090909] px-4 py-5 sm:px-6 lg:px-8" aria-labelledby="home-screen-heading">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
          <div>
            <h2 id="home-screen-heading" className="text-lg font-black text-white">Keep VarsityVue one tap away.</h2>
            <p className="mt-1 text-sm text-white/60">Add it to your phone&apos;s Home Screen for quick access on game night.</p>
          </div>
          <Link href="/add-to-home-screen" className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Add to Home Screen →</Link>
        </div>
      </section>
    </main>
  );
}

function HeroTeam({ school, team, standing, align, rank, result, teamNameSize }: {
  school?: ReturnType<typeof getSchoolBySlug>;
  team: string;
  standing?: ReturnType<typeof getStandingForSchoolFromGames>;
  align: "left" | "right";
  rank?: number;
  result?: "W" | "L";
  teamNameSize: string;
}) {
  const identity = (
    <>
      {school && <div className="mb-1.5 flex justify-center sm:mb-4"><ProgramLogo school={school} size="sm" /></div>}
      {rank !== undefined && (
        <p className="mb-1.5 sm:mb-2">
          <span className="inline-flex rounded-full border border-white/20 bg-white/[0.08] px-2.5 py-1 text-[10px] font-black leading-none text-white sm:px-3 sm:text-xs">No. {rank}</span>
        </p>
      )}
      <div className="flex items-center justify-center gap-1.5 sm:gap-3">
        <h2 className={`${teamNameSize} min-w-0 text-balance break-normal font-black uppercase leading-[0.95] tracking-tight text-white [hyphens:none]`}>{team}</h2>
        {result && (
          <span className={`hidden h-7 min-w-7 items-center justify-center rounded-full border px-2 text-xs font-black sm:inline-flex ${result === "W" ? "border-emerald-400/35 bg-emerald-400/15 text-emerald-300" : "border-white/15 bg-white/[0.06] text-white/55"}`}>{result}</span>
        )}
      </div>
      {school?.mascot && <p className="mt-1 truncate text-[8px] font-black uppercase tracking-[0.12em] text-white/45 sm:mt-2 sm:text-sm sm:tracking-[0.22em]">{school.mascot}</p>}
    </>
  );

  return (
    <div data-side={align} className="min-w-0 text-center">
      {school ? (
        <Link
          href={`/schools/${school.slug}`}
          aria-label={`View ${school.fullName} school hub`}
          className="group/team block min-h-24 rounded-2xl px-1 py-1 outline-none transition hover:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
        >
          {identity}
        </Link>
      ) : identity}
      <RecordLine overallWins={standing?.overallWins} overallLosses={standing?.overallLosses} districtWins={standing?.districtWins} districtLosses={standing?.districtLosses} />
    </div>
  );
}

function RecordLine({ overallWins, overallLosses, districtWins, districtLosses }: {
  overallWins?: number;
  overallLosses?: number;
  districtWins?: number;
  districtLosses?: number;
}) {
  const hasOverallResult = (overallWins ?? 0) > 0 || (overallLosses ?? 0) > 0;
  const hasDistrictResult = (districtWins ?? 0) > 0 || (districtLosses ?? 0) > 0;

  return (
    <p className="mt-1 text-[8px] font-black uppercase tracking-[0.08em] text-white/55 sm:mt-2 sm:text-sm sm:tracking-[0.12em]">
      <span>{hasOverallResult ? `${overallWins ?? 0}-${overallLosses ?? 0}` : "—"}</span>
      <span className="hidden sm:inline"> Overall</span>
      <span className="mx-1 text-white/25 sm:mx-1.5">·</span>
      <span>{hasDistrictResult ? `${districtWins ?? 0}-${districtLosses ?? 0}` : "—"}</span>
      <span className="hidden sm:inline"> District</span>
    </p>
  );
}
