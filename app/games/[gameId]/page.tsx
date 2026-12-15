import FinalistTitleHistory from "@/components/FinalistTitleHistory";
import StephenvilleSemifinalRecap, { hasStephenvilleSemifinalRecap } from "@/components/StephenvilleSemifinalRecap";
import ScoreFreshnessBoundary from "@/components/ScoreFreshnessBoundary";
import { completePostseasonStanding } from "@/lib/playoff-record-presentation";
import { gameCenterTeamCaption, gameOpponentPrefix } from "@/lib/game-site-presentation";
import { normalizePlayoffDivision } from "@/lib/playoff-division";
import { safeGamesReturn } from "@/lib/unified-games";
import { pairedRegionalFinal } from "@/lib/featured-regional-finals";
import { verifiedWinner } from "@/lib/playoff-bracket-advancement";
import ShareGameButton from "@/components/ShareGameButton";
import ScoreAttribution from "@/components/ScoreAttribution";
import GameCenterRefresh from "@/components/GameCenterRefresh";
import { weeklyGameDto } from "@/lib/weekly-game-dto";
import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getDynamicGameById, getDynamicGamesSnapshot } from "@/lib/dynamic-games";
import { liveGameContext } from "@/lib/live-period";
import { getGameStats } from "@/lib/game-stats";
import { getSchoolBySlug } from "@/lib/schools";
import { getDistrictById } from "@/lib/districts";
import { getStandingForSchoolFromGames } from "@/lib/standings";
import { formatTouchdownCount } from "@/lib/stat-values";
import { getPlayerId } from "@/lib/player-identity";
import { getPlayerProfile } from "@/lib/player-profiles";
import { createPublicReadClient, readPublicClaims } from "@/lib/supabase/server";
import { getVisibleGamePreview } from "@/data/game-previews";
import { getPublishedGamePreview } from "@/lib/articles";
import { getGameStatAvailability, getStatAvailabilityLabel } from "@/data/stat-availability";
import ExtendedGameStatsPanel from "@/components/ExtendedGameStatsPanel";
import StatCompletenessBadge from "@/components/StatCompletenessBadge";
import { getSchoolLogoImageStyle } from "@/data/school-logos";
import { getSchoolLogoPath } from "@/data/school-logos";
import { getScoreboardTeamIdentity } from "@/data/scoreboard-team-identities";
import Image from "next/image";
import SchoolFollowControl from "@/components/SchoolFollowControl";
import TrackedPickemLink from "@/components/TrackedPickemLink";
import type { TeamStatLine } from "@/data/game-stats";
import { combineCategoryStates, getGameCategoryCompleteness } from "@/lib/stat-completeness";
import type { Game, MediaLink, UILClassification } from "@/types/platform";
import { getGamePresentation } from "@/lib/game-presentation";

type FollowSearchParams = {
  return?: string;
  followed?: string;
  unfollowed?: string;
  finishFollow?: string;
  followError?: string;
};
type GamePageProps = {
  params: Promise<{ gameId: string }>;
  searchParams: Promise<FollowSearchParams>;
};
const VARSITYVUE_PRIMARY = "#8B1020"; const VARSITYVUE_ACCENT = "#F4EBDD"; const VARSITYVUE_BG = "#050505";
function formatClassification(classification: UILClassification) { if (!classification.division) return classification.conference; return `${classification.conference} Division ${classification.division === "D1" ? "I" : "II"}`; }
function parseKickoff(kickoff?: string) { if (!kickoff) return null; if (!kickoff.includes("T")) { const [year, month, day] = kickoff.split("-").map(Number); if (!year || !month || !day) return null; const parsed = new Date(Date.UTC(year, month - 1, day, 12)); return Number.isNaN(parsed.getTime()) ? null : parsed; } const parsed = new Date(kickoff); return Number.isNaN(parsed.getTime()) ? null : parsed; }
function formatGameDate(kickoff?: string) { const parsed = parseKickoff(kickoff); if (!parsed) return "Date TBD"; return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: kickoff?.includes("T") ? "America/Chicago" : "UTC" }).format(parsed); }
function formatShortGameDate(kickoff?: string) { const parsed = parseKickoff(kickoff); if (!parsed) return "Date TBD"; return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: kickoff?.includes("T") ? "America/Chicago" : "UTC" }).format(parsed); }
function formatGameTime(kickoff?: string) { if (!kickoff || !kickoff.includes("T")) return "Time TBD"; const parsed = parseKickoff(kickoff); if (!parsed) return "Time TBD"; return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" }).format(parsed); }
function getGameStatusLabel(game: Game) { return getGamePresentation(game).label; }
function getGameTypeLabel(gameType: string, week?: number, playoffRound?: string) { if (gameType === "scrimmage") return "Scrimmage"; if (gameType === "playoff") return playoffRound ?? "Playoff"; return week === undefined ? "Week TBD" : `Week ${week}`; }
function getSchemaEventStatus(status: string) { if (status === "final") return "https://schema.org/EventCompleted"; if (status === "cancelled") return "https://schema.org/EventCancelled"; if (status === "postponed") return "https://schema.org/EventPostponed"; return "https://schema.org/EventScheduled"; }
function getMapUrl(game: { venue: string; venueAddress?: string; homeTeam: string; isNeutralSite?: boolean | null }) { const query = game.venueAddress?.trim() || `${game.venue} Texas`; return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`; }

export async function generateMetadata({ params }: GamePageProps): Promise<Metadata> { const { gameId } = await params; const game = await getDynamicGameById(gameId); if (!game) return { title: "Game Not Found" }; const homeTeamName = game.homeTeam ?? "Home Team"; const awayTeamName = game.awayTeam ?? "Away Team"; const stats = getGameStats(game.id); const preview = getVisibleGamePreview(game); const description = preview?.excerpt ?? (stats ? `${awayTeamName} ${gameOpponentPrefix(game)} ${homeTeamName} game center with final score, verified statistics, venue information, and VarsityVue coverage.` : `${awayTeamName} ${gameOpponentPrefix(game)} ${homeTeamName} game center with score, schedule, venue information, and VarsityVue coverage.`); return { title: `${awayTeamName} ${gameOpponentPrefix(game)} ${homeTeamName}`, description }; }

export default async function GamePage({ params, searchParams }: GamePageProps) {
  const [{ gameId }, followParams, followSupabase] = await Promise.all([params, searchParams, createPublicReadClient()]);
  const [dynamicSnapshot, { data: followClaims, error: claimsError }] = await Promise.all([getDynamicGamesSnapshot(), readPublicClaims()]);
  const dynamicGames = dynamicSnapshot.games;
  const game = dynamicGames.find((candidate) => candidate.id === gameId); if (!game) notFound();
  const showTitleHistory = game.season === 2026 && game.playoff?.round === "State Championship";
  const regional = game.playoff?.round === "Regional Semifinal" || game.playoff?.round === "Regional Final" ? game.playoff : undefined;
  const regionIndex = ["I", "II", "III", "IV"].indexOf(regional?.region ?? "");
  const divisionId = normalizePlayoffDivision(regional?.division)?.replace("D", "-D");
  const related = pairedRegionalFinal(game, dynamicGames);
  const otherWinner = verifiedWinner(related);
  const otherPresentation = related && getGamePresentation(related);
  const confirmedAt = game.scoreVerifiedAt;
  const bracketHref = divisionId && regionIndex >= 0 && game.awayTeam
    ? "/playoffs?school=" + encodeURIComponent([divisionId, regionIndex, game.awayTeam].join("|")) + "#brackets"
    : undefined;
  const relatedArticle = getPublishedGamePreview(game.id);
  const stats = getGameStats(game.id); const preview = getVisibleGamePreview(game); const statAvailability = game.status === "final" ? getGameStatAvailability(game.id) : undefined; const missingStatsState = !stats && statAvailability && statAvailability.status !== "verified" ? statAvailability : undefined; const homeTeamName = game.homeTeam ?? "Home Team"; const awayTeamName = game.awayTeam ?? "Away Team"; const kickoffValue = game.kickoff ?? ""; const hasReliableKickoff = Boolean(parseKickoff(kickoffValue)); const hasVenue = Boolean(game.venue?.trim()); const venueName = hasVenue ? game.venue!.trim() : "Venue TBD";
  const homeSchool = getSchoolBySlug(game.homeSchoolSlug ?? ""); const awaySchool = getSchoolBySlug(game.awaySchoolSlug ?? ""); const homeDistrict = homeSchool ? getDistrictById(homeSchool.districtId) : undefined; const awayDistrict = awaySchool ? getDistrictById(awaySchool.districtId) : undefined; const homeStanding = homeSchool ? completePostseasonStanding(getStandingForSchoolFromGames(homeSchool.slug, dynamicGames), dynamicGames, homeSchool.slug) : undefined; const awayStanding = awaySchool ? completePostseasonStanding(getStandingForSchoolFromGames(awaySchool.slug, dynamicGames), dynamicGames, awaySchool.slug) : undefined;
  const followSchools = Array.from(new Map(
    [awaySchool, homeSchool]
      .filter((school): school is NonNullable<typeof school> => Boolean(school))
      .map((school) => [school.slug, school]),
  ).values());
  const followUserId = followClaims?.claims?.sub;
  const followedSchoolSlugs = new Set<string>();
  let followFailed = Boolean(claimsError);
  if (followUserId && followSchools.length > 0) {
    const { data: followRows, error: followError } = await followSupabase
      .from("school_follows")
      .select("school_slug")
      .eq("user_id", followUserId)
      .in("school_slug", followSchools.map((school) => school.slug)).retry(false);
    followFailed = Boolean(followError);
    for (const row of followRows ?? []) followedSchoolSlugs.add(row.school_slug);
  }
  const awayColor = awaySchool?.colors.primary ?? VARSITYVUE_PRIMARY; const homeColor = homeSchool?.colors.primary ?? VARSITYVUE_ACCENT; const gamePresentation = getGamePresentation(game); const hasScore = gamePresentation.showScore && game.homeScore !== undefined && game.awayScore !== undefined;
  const recap = hasStephenvilleSemifinalRecap(game, gamePresentation.kind) ? <StephenvilleSemifinalRecap /> : null;
  const gameStateLabel = gamePresentation.freshness === "fresh" ? liveGameContext(game.score?.period, game.score?.clock) : gamePresentation.kind === "verified_exceptional" && game.resultType === "forfeit" ? "Final · Forfeit" : gamePresentation.label;
  const showReportScore = game.season === 2026 && game.week !== undefined && game.gameType !== "scrimmage" && game.gameType !== "bye" && ["live", "scheduled"].includes(game.status);
  const sportsEventSchema = { "@context": "https://schema.org", "@type": "SportsEvent", name: `${awayTeamName} ${gameOpponentPrefix(game)} ${homeTeamName}`, startDate: hasReliableKickoff ? kickoffValue : undefined, eventStatus: getSchemaEventStatus(game.status), eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", url: `https://varsityvue.com/games/${game.id}`, location: hasVenue ? { "@type": "Place", name: venueName, address: game.venueAddress || undefined } : undefined, competitor: [{ "@type": "SportsTeam", name: awayTeamName }, { "@type": "SportsTeam", name: homeTeamName }] };
  const teamCaption = (isHome: boolean) => gameCenterTeamCaption(game, isHome, isHome ? homeStanding : awayStanding);
  const venueCard = <InfoCard label="Venue" value={hasVenue ? `${venueName} →` : venueName}
    note={game.gameType === "playoff" && game.isNeutralSite === true ? "Neutral site" : undefined} />;
  const venueDetail = hasVenue ? (
    <a className="block" href={getMapUrl({ venue: venueName, venueAddress: game.venueAddress, homeTeam: homeTeamName, isNeutralSite: game.isNeutralSite })} target="_blank" rel="noopener noreferrer">{venueCard}</a>
  ) : venueCard;
  return <GameCenterRefresh key={game.id} game={weeklyGameDto(game, dynamicGames)} relatedGame={related ? weeklyGameDto(related, dynamicGames) : undefined} scoreLoadStatus={dynamicSnapshot.scoreLoadStatus}><main className="min-h-screen bg-[var(--vv-bg)] text-white" style={{ "--vv-primary": VARSITYVUE_PRIMARY, "--vv-away": awayColor, "--vv-home": homeColor, "--vv-accent": VARSITYVUE_ACCENT, "--vv-bg": VARSITYVUE_BG } as CSSProperties}>
      <ScoreFreshnessBoundary games={related ? [game, related] : [game]} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(sportsEventSchema) }} />
    <section className="border-b border-white/10 px-4 py-4 sm:px-6 sm:py-8 lg:px-8" style={{ background: `radial-gradient(circle at top left, ${awayColor}66 0%, transparent 38%), radial-gradient(circle at top right, ${homeColor}66 0%, transparent 38%), linear-gradient(120deg, #050505 0%, #080808 48%, #000 100%)` }}><div className="mx-auto max-w-[1440px]">
      <Link href={safeGamesReturn(followParams.return, `/games?season=${game.season}&week=${game.week ?? "all"}`)} className="text-[10px] font-black uppercase tracking-[0.12em] text-white/50 transition hover:text-white sm:text-sm sm:tracking-[0.14em]">← Back to Games</Link>
      {bracketHref && regional && <Link href={bracketHref} className="ml-4 inline-flex min-h-11 items-center text-xs font-bold text-white/80 underline">{regional.division} · Region {regional.region} bracket</Link>}
      {dynamicSnapshot.scoreLoadStatus === "failed" && <p role="status" className="mt-3 rounded-xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">Live score data could not be refreshed. Scheduled game information and previously verified repository results remain available.</p>}
      <div className="mt-3 overflow-hidden rounded-[1.25rem] border border-white/10 bg-white/[0.045] shadow-2xl sm:mt-6 sm:rounded-[2rem]">
        <div className="border-b border-white/10 bg-black/35 p-3 sm:p-5"><div className="flex flex-wrap gap-1.5 sm:gap-2"><Badge label="Game Center" /><Badge label={getGameStatusLabel(game)} /><Badge label={getGameTypeLabel(game.gameType, game.week, game.playoff?.round)} />{stats && <Badge label="Verified Stats · Coverage Varies" />}{missingStatsState && <Badge label={getStatAvailabilityLabel(missingStatsState.status)} className="border-amber-300/20 bg-amber-300/10 text-amber-100/75" />}{preview && <Badge label={preview.eyebrow} className="hidden sm:inline-flex" />}{game.districtGame && <Badge label="District Game" className="hidden sm:inline-flex" />}</div></div>
        <div className="p-3 sm:p-6 md:p-8">
          <div aria-label="Matchup scoreboard" role="group" className="grid min-w-0 gap-2 md:grid-cols-2 md:gap-4">
            <TeamBlock label={teamCaption(false)} team={awayTeamName} school={awaySchool} districtName={awayDistrict?.name} score={hasScore ? game.awayScore : undefined} titleHistory={showTitleHistory && <FinalistTitleHistory slug={game.awaySchoolSlug} final={game.status === "final"} />} />
            <TeamBlock label={teamCaption(true)} team={homeTeamName} school={homeSchool} districtName={homeDistrict?.name} score={hasScore ? game.homeScore : undefined} titleHistory={showTitleHistory && <FinalistTitleHistory slug={game.homeSchoolSlug} final={game.status === "final"} />} />
          </div>
          {gameStateLabel !== getGameStatusLabel(game) && <p className="mt-2 text-sm font-bold text-white">{gameStateLabel}</p>}
          <ScoreAttribution game={game} detail />
          {confirmedAt && Number.isFinite(Date.parse(confirmedAt)) && <p className="mt-1 text-center text-xs text-white/70">Score confirmed <time dateTime={confirmedAt}>{new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(confirmedAt))}</time></p>}
          <div className="lg:hidden">
            <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-white/10 pt-2.5 sm:mt-3 sm:pt-3"><div><p className="text-[8px] font-black uppercase tracking-[0.13em] text-white/30 sm:text-[9px] sm:tracking-[0.15em]">{getGameTypeLabel(game.gameType, game.week, game.playoff?.round)}</p><p className="mt-0.5 text-[11px] font-black text-white/65 sm:mt-1 sm:text-xs">{formatShortGameDate(kickoffValue)}</p></div><div className="text-right"><p className="text-[8px] font-black uppercase tracking-[0.13em] text-white/30 sm:text-[9px] sm:tracking-[0.15em]">Kickoff</p><p className="mt-0.5 text-[11px] font-black text-white/65 sm:mt-1 sm:text-xs">{formatGameTime(kickoffValue)}</p></div></div>
            <div className="mt-2.5 sm:mt-3">{venueDetail}</div>
          </div>
          <p className="mt-3 hidden text-sm font-bold text-white/75 lg:block">{formatGameDate(kickoffValue)}</p>
          <GameCenterActions links={game.id === "2026-area-2a-d2-ii-3" ? [...(game.mediaLinks ?? []), { label: "KOXE Goldthwaite audio", url: "https://www.koxe.com/live-streaming-video-goldthwaite/", type: "radio" as const }, { label: "NFHS Network Goldthwaite video", url: "https://www.nfhsnetwork.com/events/uil/gamff9a80a1c6", type: "stream" as const }] : game.gameType === "playoff" && [game.homeTeam, game.awayTeam].some((name) => name?.toLowerCase() === "mason") && [game.homeTeam, game.awayTeam].some((name) => name?.toLowerCase() === "tioga") ? [...(game.mediaLinks ?? []), { label: "NFHS Network Mason Tioga video", url: "https://www.nfhsnetwork.com/events/uil/gam514c012e66", type: "stream" as const }] : game.id === "2026-area-2a-d1-ii-1" ? [...(game.mediaLinks ?? []), { label: "NFHS Network Cisco Johnson City video", url: "https://www.nfhsnetwork.com/events/cisco-high-school-cisco-tx/gam2495ee81d0", type: "stream" as const }] : game.mediaLinks} gameId={game.id} gameStatus={game.status} showReportScore={showReportScore} />
          {game.id === "2026-state-championship-2a-d2" && ["upcoming", "live"].includes(game.status) && (
            <a data-game-action="broadcast" href="https://www.youtube.com/watch?v=u0XpAUrlU3k"
               target="_blank" rel="noopener noreferrer"
               className="mt-3 flex min-h-11 w-fit flex-col rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2">
              <span>Bremond hometown broadcast <span aria-hidden="true">↗</span></span>
              <span className="text-xs font-medium text-white/80">
                {game.status === "upcoming" ? "YouTube · Pregame at 6:30 PM CT" : "Bremond Tigers Football on YouTube"}
              </span>
            </a>
          )}
          {game.season === 2026 && game.playoff?.round === "State Championship" && ["upcoming", "live"].includes(game.status) && (
            <a className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-white underline underline-offset-4"
               href="https://www.uiltexas.org/football/state/football-state-championships-broadcast-information">
              Where to watch for free · UIL TV and streaming guide
            </a>
          )}
          {related && otherPresentation && <section className="mt-3 rounded-xl border border-white/15 bg-white/[0.04] p-3">
            <h2 className="text-sm font-bold">State semifinal opponent</h2>
            <p className="mt-1 text-sm text-white/75">{verifiedWinner(game) ?? "The winner of this game"} faces {otherWinner ?? "the winner of the other regional final"}.</p>
            <Link data-game-action="related_game" href={`/games/${related.id}`} className="mt-1 inline-flex min-h-11 items-center font-bold underline">
              {related.awayTeam}{otherPresentation.showScore && related.publicScoreVerified ? ` ${related.awayScore ?? "—"}` : ""} vs. {related.homeTeam}{otherPresentation.showScore && related.publicScoreVerified ? ` ${related.homeScore ?? "—"}` : ""} · {otherPresentation.label}
            </Link>
          </section>}
          <GamePickemAction gameId={game.id} />
          {followFailed ? <p role="status" className="mt-3 text-center text-xs text-white/60">Your followed teams are temporarily unavailable.</p> : followSchools.length > 0 && <GameFollowPrompt schools={followSchools} gameId={game.id} isAuthenticated={Boolean(followUserId)} followedSchoolSlugs={followedSchoolSlugs} followParams={followParams} />}
          <div className="mt-8 hidden gap-3 lg:grid lg:grid-cols-4"><InfoCard label="Date" value={formatGameDate(kickoffValue)} /><InfoCard label="Kickoff" value={formatGameTime(kickoffValue)} />{venueDetail}<InfoCard label="Coverage" value={stats ? "Verified Postgame" : missingStatsState ? getStatAvailabilityLabel(missingStatsState.status) : preview ? "Preview Published" : gamePresentation.kind === "verified_final" || gamePresentation.kind === "verified_exceptional" ? "Postgame" : gamePresentation.kind === "verified_live" ? "Live Updates" : gamePresentation.kind === "kickoff_window" ? "Live score unavailable" : "Game Center"} /></div>
        </div>
      </div>
    </div></section>
    <section className="px-4 py-5 sm:px-6 sm:py-8 lg:px-8"><div className="mx-auto max-w-[1440px] space-y-4 sm:space-y-6">{missingStatsState && <section className="rounded-[1.35rem] border border-amber-300/15 bg-amber-300/[0.06] p-4 shadow-2xl sm:rounded-[1.75rem] sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[9px] font-black uppercase tracking-[0.18em] text-amber-100/60 sm:text-[10px] sm:tracking-[0.22em]">Stat Availability</p><h2 className="mt-1.5 text-lg font-black text-white sm:text-xl">{getStatAvailabilityLabel(missingStatsState.status)}</h2><p className="mt-2 max-w-3xl text-xs leading-5 text-white/55 sm:text-sm sm:leading-6">{missingStatsState.note ?? "Verified game statistics are not currently on file for this matchup."}</p></div><Link href="/submit" className="shrink-0 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-[9px] font-black uppercase tracking-[0.12em] text-white/60 transition hover:bg-white/10 hover:text-white sm:text-[10px]">Submit stats →</Link></div></section>}{stats ? <>{recap}<VerifiedStatsSection stats={stats} homeTeamName={homeTeamName} awayTeamName={awayTeamName} homeSchoolSlug={game.homeSchoolSlug ?? ""} awaySchoolSlug={game.awaySchoolSlug ?? ""} /><ExtendedGameStatsPanel gameId={game.id} awayTeamName={awayTeamName} homeTeamName={homeTeamName} /></> : <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1.35fr_0.75fr]"><section className="overflow-hidden rounded-[1.35rem] border border-white/10 bg-white/[0.045] shadow-2xl sm:rounded-[1.75rem]"><div className="h-1 bg-[linear-gradient(90deg,var(--vv-away)_0%,var(--vv-away)_50%,var(--vv-home)_50%,var(--vv-home)_100%)] sm:h-1.5" /><div className="p-4 sm:p-7">{recap ?? (preview ? <><p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/45 sm:text-xs sm:tracking-[0.28em]">{preview.eyebrow}</p><h1 className="mt-2 text-2xl font-black leading-tight text-white sm:mt-3 sm:text-3xl md:text-4xl">{preview.title}</h1><p className="mt-3 max-w-3xl text-sm font-semibold leading-6 text-white/70 sm:mt-4 sm:text-lg sm:leading-8">{preview.excerpt}</p>{preview.quickFacts && preview.quickFacts.length > 0 && <div className="mt-4 grid gap-2 border-t border-white/10 pt-4 sm:mt-6 sm:grid-cols-2 sm:gap-3 sm:pt-5">{preview.quickFacts.map((fact) => <div key={fact.label} className="rounded-xl border border-white/10 bg-black/30 p-3 sm:p-4"><p className="text-[8px] font-black uppercase tracking-[0.14em] text-white/35 sm:text-[9px] sm:tracking-[0.16em]">{fact.label}</p><p className="mt-1.5 text-xs font-black leading-5 text-white/80 sm:mt-2 sm:text-sm sm:leading-6">{fact.value}</p></div>)}</div>}{preview.paragraphs.length > 0 && <div className="mt-4 max-w-3xl space-y-3 border-t border-white/10 pt-4 text-sm sm:mt-7 sm:space-y-5 sm:pt-6 sm:text-base">{preview.paragraphs.map((paragraph) => <p key={paragraph} className="leading-6 text-white/65 sm:leading-7">{paragraph}</p>)}</div>}{preview.coverageHref && <Link href={preview.coverageHref} className="mt-4 inline-flex rounded-xl border border-white/15 bg-white px-4 py-3 text-[10px] font-black uppercase tracking-[0.12em] text-black transition hover:bg-white/90 sm:mt-6 sm:px-5 sm:text-xs sm:tracking-[0.14em]">{preview.coverageLabel ?? "Read Full Preview →"}</Link>}</> : <><p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/45 sm:text-xs sm:tracking-[0.28em]">{gamePresentation.kind === "verified_final" || gamePresentation.kind === "verified_exceptional" ? "Final Result" : gamePresentation.kind === "verified_live" ? "Live Game Center" : gamePresentation.kind === "kickoff_window" ? "Kickoff Window" : gamePresentation.kind === "awaiting_score_update" ? gamePresentation.label : gamePresentation.kind === "awaiting_verification" ? "Result Pending" : gamePresentation.kind === "postponed" ? "Game Postponed" : gamePresentation.kind === "cancelled" ? "Game Cancelled" : "Pregame Matchup Center"}</p><h1 className="mt-2 text-2xl font-black leading-tight text-white sm:mt-3 sm:text-3xl md:text-4xl">{awayTeamName} {gameOpponentPrefix(game)} {homeTeamName}</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-white/60 sm:mt-4 sm:text-base sm:leading-7">{gamePresentation.kind === "verified_final" || gamePresentation.kind === "verified_exceptional" ? "The final result is on the board. Additional postgame coverage will appear here as verified information becomes available." : gamePresentation.kind === "verified_live" ? "VarsityVue has a verified live score for this game. Score updates appear above as verified reports are received, with postgame information added after the final." : gamePresentation.kind === "kickoff_window" ? "The scheduled kickoff time has passed, but VarsityVue does not have a confirmed live score. Score reporting remains open while the result is verified." : gamePresentation.kind === "awaiting_score_update" ? "The last verified score is shown above. A new verified report will update this game." : gamePresentation.kind === "awaiting_verification" ? "The scheduled game window has passed, but VarsityVue does not yet have a verified final. Final-score reporting remains open." : gamePresentation.kind === "postponed" ? "This game has been postponed. VarsityVue will update the matchup when a new verified date or status is available." : gamePresentation.kind === "cancelled" ? "This game has been cancelled. Score reporting and live broadcast actions are closed." : `VarsityVue is tracking this ${getGameTypeLabel(game.gameType, game.week, game.playoff?.round).toLowerCase()} matchup. Confirmed game details appear here first, with additional coverage added as verified information becomes available.`}</p></>)}</div></section><aside className="rounded-[1.35rem] border border-white/10 bg-white/[0.045] p-4 shadow-2xl sm:rounded-[1.75rem] sm:p-7"><p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/45 sm:text-xs sm:tracking-[0.28em]">Game Information</p><div className="mt-3 space-y-2 sm:mt-5 sm:space-y-3"><Fact label="Kickoff" value={`${formatGameDate(kickoffValue)} · ${formatGameTime(kickoffValue)}`} /><Fact label="Venue" value={venueName} />{game.gameType === "playoff" && <Link href="/playoffs" className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4">Playoff Central →</Link>}<Fact label="Game Type" value={getGameTypeLabel(game.gameType, game.week, game.playoff?.round)} />{preview && <Fact label="Feature" value={preview.eyebrow} />}</div></aside></div>}
    <div className="flex flex-wrap gap-2 sm:gap-3">{relatedArticle && <LinkButton href={`/coverage/${relatedArticle.slug}`} label="Read Game Preview →" />}{awaySchool && <LinkButton href={`/schools/${awaySchool.slug}`} label={`View ${awaySchool.name} Hub →`} />}{homeSchool && <LinkButton href={`/schools/${homeSchool.slug}`} label={`View ${homeSchool.name} Hub →`} />}<LinkButton href="/coverage" label="VarsityVue Coverage →" /></div></div></section>
  </main></GameCenterRefresh>;
}

function GameFollowPrompt({ schools, gameId, isAuthenticated, followedSchoolSlugs, followParams }: { schools: NonNullable<ReturnType<typeof getSchoolBySlug>>[]; gameId: string; isAuthenticated: boolean; followedSchoolSlugs: Set<string>; followParams: FollowSearchParams }) {
  return <section aria-label="Follow teams in this game" className="mt-3 border-t border-white/10 pt-3 sm:mt-5 sm:pt-5"><p className="text-center text-[8px] font-black uppercase tracking-[0.16em] text-white/30 sm:text-[9px] sm:tracking-[0.18em]">Follow These Programs</p><p className="mx-auto mt-1 max-w-xl text-center text-[9px] leading-4 text-white/40 sm:text-[10px]">Follow a team to see its games and coverage first. Email alerts are a separate choice in Account.</p><div className={`mt-2 grid gap-2 sm:mt-3 ${schools.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>{schools.map((school) => { const isFollowing = followedSchoolSlugs.has(school.slug); const finishFollowing = isAuthenticated && !isFollowing && followParams.finishFollow === school.slug; const message = isFollowing && followParams.followed === school.slug ? `You’re now following ${school.name}.` : !isFollowing && followParams.unfollowed === school.slug ? `You are no longer following ${school.name}.` : finishFollowing ? followParams.followError === "1" ? "Authentication succeeded, but the follow still needs your confirmation." : `Authentication succeeded. Select Finish Following to follow ${school.name}.` : ""; return <div key={school.slug} className="min-w-0 rounded-xl border border-white/10 bg-black/20 p-2.5 text-center sm:p-3"><p className="mb-2 truncate text-[10px] font-black text-white/65 sm:text-xs">{school.name}</p><SchoolFollowControl schoolName={school.name} schoolSlug={school.slug} isAuthenticated={isAuthenticated} isFollowing={isFollowing} finishFollowing={finishFollowing} initialMessage={message} sourceSurface="game_center" sourceId={gameId} compact /></div>; })}</div></section>;
}

async function GamePickemAction({ gameId }: { gameId: string }) {
  const supabase = await createPublicReadClient();
  const { data: pickemGame } = await supabase
    .from("pickem_game_cards")
    .select("id")
    .eq("game_id", gameId)
    .eq("is_locked", false)
    .limit(1)
    .maybeSingle().retry(false);

  if (!pickemGame) return null;

  return <div className="mt-2"><TrackedPickemLink surface="game_center" gameId={gameId} className="inline-flex rounded-lg border border-[var(--vv-accent)]/30 bg-[var(--vv-primary)]/30 px-3 py-2.5 text-[10px] font-black uppercase tracking-[0.1em] text-white transition hover:bg-[var(--vv-primary)]/50 sm:rounded-xl sm:px-4 sm:py-3 sm:text-xs sm:tracking-[0.14em]">Make Your Pick →</TrackedPickemLink></div>;
}

function VerifiedStatsSection({ stats, homeTeamName, awayTeamName, homeSchoolSlug, awaySchoolSlug }: { stats: NonNullable<ReturnType<typeof getGameStats>>; homeTeamName: string; awayTeamName: string; homeSchoolSlug: string; awaySchoolSlug: string }) {
  const homeTeamStats = stats.teamStats.find((line) => line.schoolSlug === homeSchoolSlug);
  const awayTeamStats = stats.teamStats.find((line) => line.schoolSlug === awaySchoolSlug);
  const homeQuarter = stats.quarterScores.find((line) => line.schoolSlug === homeSchoolSlug);
  const awayQuarter = stats.quarterScores.find((line) => line.schoolSlug === awaySchoolSlug);
  const hasQuarterSplits = Boolean(homeQuarter?.quarters.length === 4 && awayQuarter?.quarters.length === 4);
  const combinedCompleteness = (category: "quarterScoring" | "scoringPlays" | "teamStats") => combineCategoryStates([
    getGameCategoryCompleteness(stats, awaySchoolSlug, category),
    getGameCategoryCompleteness(stats, homeSchoolSlug, category),
  ], category === "quarterScoring" ? Boolean(homeQuarter || awayQuarter) : category === "scoringPlays" ? stats.scoringPlays.length > 0 : Boolean(homeTeamStats || awayTeamStats));
  const quarterCompleteness = combinedCompleteness("quarterScoring");
  const scoringCompleteness = combinedCompleteness("scoringPlays");
  const teamCompleteness = combinedCompleteness("teamStats");
  const additionalRows = [
    { label: "First Downs", away: awayTeamStats?.firstDowns, home: homeTeamStats?.firstDowns },
    { label: "Fumbles-Lost", away: formatFumbles(awayTeamStats), home: formatFumbles(homeTeamStats) },
    { label: "Penalties", away: formatPenalties(awayTeamStats), home: formatPenalties(homeTeamStats) },
    { label: "Punts", away: formatPunts(awayTeamStats), home: formatPunts(homeTeamStats) },
  ].filter((row) => row.away !== undefined || row.home !== undefined);

  return <><section className="overflow-hidden rounded-[1.35rem] border border-white/10 bg-white/[0.045] shadow-2xl sm:rounded-[1.75rem]"><div className="h-1 bg-[linear-gradient(90deg,var(--vv-away)_0%,var(--vv-away)_50%,var(--vv-home)_50%,var(--vv-home)_100%)] sm:h-1.5" /><div className="p-4 sm:p-7"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/45 sm:text-xs sm:tracking-[0.28em]">Verified Postgame</p><h1 className="mt-2 text-2xl font-black leading-tight text-white sm:mt-3 sm:text-3xl md:text-4xl">Game statistics & scoring summary</h1></div><StatCompletenessBadge completeness={quarterCompleteness} hasValues={Boolean(homeQuarter || awayQuarter)} /></div>{homeQuarter && awayQuarter && <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-black/30 sm:mt-7 sm:rounded-2xl">{hasQuarterSplits ? <table className="w-full min-w-[480px] text-xs sm:min-w-[560px] sm:text-sm"><thead className="border-b border-white/10 text-white/40"><tr><th className="px-3 py-2.5 text-left sm:px-4 sm:py-3">Team</th><th className="px-3 py-2.5 text-center sm:px-4 sm:py-3">1</th><th className="px-3 py-2.5 text-center sm:px-4 sm:py-3">2</th><th className="px-3 py-2.5 text-center sm:px-4 sm:py-3">3</th><th className="px-3 py-2.5 text-center sm:px-4 sm:py-3">4</th><th className="px-3 py-2.5 text-center sm:px-4 sm:py-3">Final</th></tr></thead><tbody className="font-black text-white/85"><QuarterRow team={awayTeamName} line={awayQuarter} /><QuarterRow team={homeTeamName} line={homeQuarter} /></tbody></table> : <><table className="w-full text-xs sm:text-sm"><thead className="border-b border-white/10 text-white/40"><tr><th className="px-3 py-2.5 text-left sm:px-4 sm:py-3">Team</th><th className="px-3 py-2.5 text-center sm:px-4 sm:py-3">Final</th></tr></thead><tbody className="font-black text-white/85"><QuarterRow team={awayTeamName} line={awayQuarter} showQuarters={false} /><QuarterRow team={homeTeamName} line={homeQuarter} showQuarters={false} /></tbody></table><p className="border-t border-white/10 px-3 py-2.5 text-[10px] font-semibold leading-4 text-white/45 sm:px-4 sm:py-3 sm:text-xs sm:leading-5">Quarter-by-quarter scoring is unavailable for this game. Verified final scores are shown above.</p></>}</div>}</div></section>
  <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1.15fr_0.85fr]"><section className="rounded-[1.35rem] border border-white/10 bg-white/[0.045] p-4 shadow-2xl sm:rounded-[1.75rem] sm:p-7"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/45 sm:text-xs sm:tracking-[0.28em]">Team Comparison</p><h2 className="mt-2 text-xl font-black sm:mt-3 sm:text-2xl">By the numbers</h2></div><StatCompletenessBadge completeness={teamCompleteness} hasValues={Boolean(homeTeamStats || awayTeamStats)} /></div><div className="mt-4 space-y-1.5 sm:mt-6 sm:space-y-2"><ComparisonRow label="Rushing" away={formatRush(awayTeamStats)} home={formatRush(homeTeamStats)} /><ComparisonRow label="Passing Yards" away={awayTeamStats?.passingYards} home={homeTeamStats?.passingYards} /><ComparisonRow label="Total Yards" away={awayTeamStats?.totalYards} home={homeTeamStats?.totalYards} /><ComparisonRow label="Comp-Att-INT" away={formatPassing(awayTeamStats)} home={formatPassing(homeTeamStats)} /></div><div className="mt-3 grid grid-cols-[1fr_auto_1fr] text-[8px] font-black uppercase tracking-[0.1em] text-white/35 sm:mt-4 sm:text-[10px] sm:tracking-[0.14em]"><span>{awayTeamName}</span><span>Stat</span><span className="text-right">{homeTeamName}</span></div>{additionalRows.length > 0 && <div className="mt-5 border-t border-white/10 pt-4 sm:mt-6 sm:pt-5"><p className="text-[8px] font-black uppercase tracking-[0.16em] text-white/35 sm:text-[10px] sm:tracking-[0.2em]">Additional Team Stats</p><p className="mt-1.5 text-[10px] leading-4 text-white/35 sm:text-xs sm:leading-5">Shown only when verified data is available for this matchup.</p><div className="mt-3 space-y-1.5 sm:mt-4 sm:space-y-2">{additionalRows.map((row) => <ComparisonRow key={row.label} label={row.label} away={row.away} home={row.home} />)}</div></div>}</section>
  <details className="group rounded-[1.35rem] border border-white/10 bg-white/[0.045] shadow-2xl sm:rounded-[1.75rem]" open={stats.scoringPlays.length > 0 && stats.scoringPlays.length <= 6}><summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:gap-4 sm:p-7"><div><p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/45 sm:text-xs sm:tracking-[0.28em]">Scoring Summary</p><p className="mt-1.5 text-xs font-bold text-white/55 sm:mt-2 sm:text-sm">{scoringCompleteness.status === "unavailable" ? "Scoring-play detail unavailable" : `${stats.scoringPlays.length} verified scoring ${stats.scoringPlays.length === 1 ? "play" : "plays"} on file`}</p></div><div className="flex items-center gap-2"><StatCompletenessBadge completeness={scoringCompleteness} hasValues={stats.scoringPlays.length > 0} compact /><span className="text-base text-white/50 transition-transform group-open:rotate-180 sm:text-lg">⌄</span></div></summary>{stats.scoringPlays.length > 0 && <div className="border-t border-white/10 px-4 pb-4 pt-3 sm:px-7 sm:pb-7 sm:pt-5"><div className="space-y-2 sm:space-y-3">{stats.scoringPlays.map((play, index) => <div key={`${play.quarter}-${play.clock}-${index}`} className="rounded-lg border border-white/10 bg-black/30 p-3 sm:rounded-xl sm:p-4"><div className="flex items-center justify-between gap-3 text-[8px] font-black uppercase tracking-[0.12em] text-white/40 sm:text-[10px] sm:tracking-[0.14em]"><span>{play.quarter === "OT" ? "OT" : `${play.quarter}Q`}</span><span>{play.clock ?? ""}</span></div><p className="mt-1.5 text-xs font-bold leading-5 text-white/80 sm:mt-2 sm:text-sm">{play.description}</p></div>)}</div></div>}</details></div>
  <section className="rounded-[1.35rem] border border-white/10 bg-white/[0.045] p-4 shadow-2xl sm:rounded-[1.75rem] sm:p-7"><p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/45 sm:text-xs sm:tracking-[0.28em]">Individual Statistics</p><h2 className="mt-2 text-xl font-black sm:mt-3 sm:text-2xl">Player performances</h2><div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-2"><TeamPlayerStats teamName={awayTeamName} schoolSlug={awaySchoolSlug} stats={stats} /><TeamPlayerStats teamName={homeTeamName} schoolSlug={homeSchoolSlug} stats={stats} /></div></section></>;
}
function getStatPlayerCell(player: string, schoolSlug: string, season: number): ReactNode { const playerId = getPlayerId(schoolSlug, player, season); const profile = getPlayerProfile(playerId, season); return profile ? <Link href={`/players/${playerId}`} className="font-black text-white transition hover:text-white/70">{player}</Link> : player; }
function TeamPlayerStats({ teamName, schoolSlug, stats }: { teamName: string; schoolSlug: string; stats: NonNullable<ReturnType<typeof getGameStats>> }) { const rushing = stats.rushing.filter((line) => line.schoolSlug === schoolSlug).sort((a, b) => b.yards - a.yards); const passing = stats.passing.filter((line) => line.schoolSlug === schoolSlug).sort((a, b) => b.yards - a.yards); const receiving = stats.receiving.filter((line) => line.schoolSlug === schoolSlug).sort((a, b) => b.yards - a.yards); return <div className="rounded-xl border border-white/10 bg-black/20 p-3.5 sm:rounded-2xl sm:p-5"><div className="border-b border-white/10 pb-3 sm:pb-4"><p className="text-[8px] font-black uppercase tracking-[0.14em] text-white/35 sm:text-[10px] sm:tracking-[0.18em]">Team Statistics</p><h3 className="mt-1 text-lg font-black text-white sm:text-xl">{teamName}</h3></div><div className="mt-3.5 space-y-3.5 sm:mt-5 sm:space-y-5"><StatTable title="Rushing" completeness={getGameCategoryCompleteness(stats, schoolSlug, "rushing")} headers={["Player", "Car", "Yds", "TD"]} rows={rushing.map((line) => [getStatPlayerCell(line.player, line.schoolSlug, stats.season), line.attempts, line.yards, formatTouchdownCount(line.touchdowns)])} /><StatTable title="Passing" completeness={getGameCategoryCompleteness(stats, schoolSlug, "passing")} headers={["Player", "C/A", "Yds", "TD", "INT"]} rows={passing.map((line) => [getStatPlayerCell(line.player, line.schoolSlug, stats.season), `${line.completions}/${line.attempts}`, line.yards, formatTouchdownCount(line.touchdowns), line.interceptions ?? "—"])} /><StatTable title="Receiving" completeness={getGameCategoryCompleteness(stats, schoolSlug, "receiving")} headers={["Player", "Rec", "Yds", "TD"]} rows={receiving.map((line) => [getStatPlayerCell(line.player, line.schoolSlug, stats.season), line.receptions, line.yards, formatTouchdownCount(line.touchdowns)])} /></div></div>; }
function QuarterRow({ team, line, showQuarters = true }: { team: string; line: { quarters: number[]; total: number }; showQuarters?: boolean }) { return <tr className="border-b border-white/5 last:border-0"><td className="px-3 py-3 sm:px-4 sm:py-4">{team}</td>{showQuarters && line.quarters.map((score, index) => <td key={index} className="px-3 py-3 text-center sm:px-4 sm:py-4">{score}</td>)}<td className="px-3 py-3 text-center text-base sm:px-4 sm:py-4 sm:text-lg">{line.total}</td></tr>; }
function ComparisonRow({ label, away, home }: { label: string; away: string | number | undefined; home: string | number | undefined }) { return <div className="grid grid-cols-[1fr_auto_1fr] items-center rounded-lg border border-white/10 bg-black/25 px-3 py-2.5 text-sm sm:rounded-xl sm:px-4 sm:py-3 sm:text-base"><span className="font-black text-white/80">{away ?? "—"}</span><span className="px-2 text-[8px] font-black uppercase tracking-[0.1em] text-white/35 sm:px-3 sm:text-[10px] sm:tracking-[0.12em]">{label}</span><span className="text-right font-black text-white/80">{home ?? "—"}</span></div>; }
function formatRush(line?: TeamStatLine) { return line?.rushingAttempts !== undefined && line.rushingYards !== undefined ? `${line.rushingAttempts}-${line.rushingYards}` : undefined; }
function formatPassing(line?: TeamStatLine) { return line?.completions !== undefined && line.passAttempts !== undefined ? `${line.completions}-${line.passAttempts}-${line.interceptionsThrown ?? "—"}` : undefined; }
function formatFumbles(line?: TeamStatLine) { return line?.fumbles !== undefined && line.fumblesLost !== undefined ? `${line.fumbles}-${line.fumblesLost}` : undefined; }
function formatPenalties(line?: TeamStatLine) { return line?.penalties !== undefined && line.penaltyYards !== undefined ? `${line.penalties}-${line.penaltyYards}` : undefined; }
function formatPunts(line?: TeamStatLine) { if (line?.punts === undefined) return undefined; return line.puntAverage !== undefined ? `${line.punts} · ${line.puntAverage} avg` : `${line.punts}`; }
function StatTable({ title, completeness, headers, rows }: { title: string; completeness: ReturnType<typeof getGameCategoryCompleteness>; headers: string[]; rows: ReactNode[][] }) { const emptyMessage = completeness.status === "unavailable" ? "This category is unavailable from the retained source." : completeness.status === "partial" ? "Verified category data is on file, but player attribution is partial and no player lines are available here." : completeness.status === "complete" ? "The retained source establishes that no player lines belong in this category." : "No verified player lines are on file; completeness has not been established."; return <div className="overflow-hidden rounded-xl border border-white/10 bg-black/30 sm:rounded-2xl"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5 text-sm font-black sm:px-4 sm:py-3 sm:text-base"><span>{title}</span><StatCompletenessBadge completeness={completeness} hasValues={rows.length > 0} compact /></div>{rows.length > 0 ? <div className="overflow-x-auto"><table className="w-full text-xs sm:text-sm"><thead className="text-[8px] uppercase tracking-[0.1em] text-white/35 sm:text-[10px] sm:tracking-[0.12em]"><tr>{headers.map((header) => <th key={header} className="px-2.5 py-2 text-left sm:px-3">{header}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index} className="border-t border-white/5">{row.map((value, cellIndex) => <td key={cellIndex} className="px-2.5 py-2 text-white/75 sm:px-3">{value}</td>)}</tr>)}</tbody></table></div> : <p className="px-3 py-3 text-[10px] leading-4 text-white/40 sm:px-4 sm:text-xs sm:leading-5">{emptyMessage}</p>}</div>; }
function TeamBlock({ label, team, school, districtName, score, titleHistory }: {
  titleHistory?: ReactNode;
  label?: string;
  team: string;
  school?: NonNullable<ReturnType<typeof getSchoolBySlug>>;
  districtName?: string;
  score?: number;
}) {
  const identity = getScoreboardTeamIdentity(team);
  const primary = school?.colors.primary ?? identity?.primary ?? "#374151";
  const trim = school?.colors.secondary ?? identity?.secondary ?? "#a1a1aa";
  const logo = school && getSchoolLogoPath(school.slug);
  const mascot = school?.mascot ?? identity?.mascot;
  const initials = school?.badgeLabel || school?.abbreviation || identity?.abbreviation || team.slice(0, 2).toUpperCase();
  const content = (
    <div style={{ "--team-color": primary, "--team-trim": trim } as CSSProperties}
      className="relative isolate flex h-full min-w-0 items-center gap-3 overflow-hidden rounded-xl border border-white/15 border-l-4 border-l-[var(--team-color)] bg-[linear-gradient(105deg,var(--team-color),color-mix(in_srgb,var(--team-color)_32%,#141414)_5rem,#191919)] py-3 pl-3 pr-6 sm:gap-4 sm:py-5">
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -right-5 -z-10 w-8 -skew-x-[16deg] border-l-[3px] border-[var(--team-trim)] bg-[var(--team-color)] shadow-[-4px_0_0_var(--team-color),-6px_0_0_var(--team-trim)]" />
      <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/20 bg-[#121212]/90 p-1.5 text-sm font-black sm:size-16">
        {logo && school ? <Image src={logo} width={64} height={64} alt="" style={getSchoolLogoImageStyle(school.slug)} className="h-full w-full object-contain" /> : initials}
      </span>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {label && <p className="text-[0.6875rem] font-semibold leading-tight text-white/75">{label}</p>}
        <h2 className="mt-1 text-xl font-black leading-tight tracking-tight text-white group-hover:underline sm:text-3xl">{team}</h2>
        {mascot && <p className="text-sm font-semibold text-white/85">{mascot}</p>}
        {titleHistory}
        {school && <p className="mt-1 hidden text-xs text-white/75 lg:block">{[formatClassification(school.classification), districtName].filter(Boolean).join(" · ")}</p>}
      </div>
      {score !== undefined && <p className="shrink-0 rounded-md bg-[#111]/90 px-2 py-1 text-3xl font-black leading-none tabular-nums text-white sm:text-5xl"><span className="sr-only">{team} score </span><span data-team-score>{score}</span></p>}
    </div>
  );
  return school ? <Link href={`/schools/${school.slug}`} className="group block min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2">{content}</Link> : content;
}
function BroadcastIcon({ type }: { type: MediaLink["type"] }) { if (type === "radio") return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 13v-2a8 8 0 0 1 16 0v2" /><path d="M4 13h3v7H5a1 1 0 0 1-1-1v-6Z" /><path d="M20 13h-3v7h2a1 1 0 0 0 1-1v-6Z" /></svg>; return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M8 5.5v13l10-6.5-10-6.5Z" /></svg>; }
const broadcastLabels: Record<string, string> = {
  "NFHS Network (Stephenville broadcast; subscription)": "Watch Stephenville broadcast · NFHS Network (Subscription)",
  "Dave Campbell’s Texas Football (Free)": "Watch Live · Free on YouTube",
  "VYPE": "Watch on VYPE",
  "KOXE Goldthwaite audio": "Listen Live · KOXE",
  "KOXE Goldthwaite video": "Video · KOXE broadcast page",
  "FTLG Radio": "Listen Live · FTLG Radio",
  "KSTV 93.1 FM": "Listen Live · KSTV 93.1 FM",
  "OnTheCall.net (Free audio)": "Listen free · OnTheCall.net",
  "NFHS Network school channel (Subscription)": "NFHS school channel · Subscription",
};

function broadcastActionLabel(link: MediaLink) {
  if (link.type === "tickets") return link.label === "Tickets" ? "Get Tickets" : link.label;
  if (["NFHS Network (Subscription)", "NFHS Network Goldthwaite video", "NFHS Network Mason Tioga video", "NFHS Network Cisco Johnson City video"].includes(link.label)) {
    return "Watch Live · NFHS Network (Subscription)";
  }
  return broadcastLabels[link.label] ?? (link.type === "radio" ? "Listen Live" : "Watch Live");
}

async function GameCenterActions({ links, gameId, gameStatus, showReportScore }: { links?: MediaLink[]; gameId: string; gameStatus: string; showReportScore: boolean }) { const actions = (links ?? []).filter((link) => ["upcoming", "live"].includes(gameStatus) && (link.type !== "tickets" ? ["stream", "radio", "tv"].includes(link.type) : gameStatus === "upcoming")); let hasPendingReport = false; if (showReportScore) { const supabase = await createPublicReadClient(); const { data: claimsData } = await readPublicClaims(); const userId = claimsData?.claims?.sub; if (userId) { const { data: pendingReport } = await supabase.from("score_submissions").select("id").eq("submitted_by", userId).eq("game_id", gameId).eq("status", "pending").limit(1).maybeSingle().retry(false); hasPendingReport = Boolean(pendingReport); } } const reportLabel = hasPendingReport ? "Pending Review" : gameStatus === "live" ? "Report Live Score" : gameStatus === "scheduled" ? "Report Final Score" : "Report Score"; const reportClass = hasPendingReport ? "border-amber-300/25 bg-amber-300/10 text-amber-100 hover:bg-amber-300/15" : gameStatus === "live" ? "border-[var(--vv-primary)] bg-[var(--vv-primary)] text-white hover:brightness-110" : "border-white/15 bg-white/[0.06] text-white/75 hover:bg-white/10 hover:text-white"; return <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3 sm:mt-4 sm:pt-4">{actions.map((link) => <a data-game-action={link.type === "tickets" ? undefined : "broadcast"} key={`${link.type}-${link.url}`} href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2.5 text-[10px] font-black uppercase tracking-[0.1em] text-white transition hover:bg-white/15 sm:gap-2 sm:rounded-xl sm:px-4 sm:py-3 sm:text-xs sm:tracking-[0.14em]">{link.type !== "tickets" && <BroadcastIcon type={link.type} />}<span>{broadcastActionLabel(link)}</span></a>)}<ShareGameButton gameId={gameId} />{showReportScore && <Link href={`/report-score?game=${encodeURIComponent(gameId)}`} className={`inline-flex items-center rounded-lg border px-3 py-2.5 text-[10px] font-black uppercase tracking-[0.1em] transition sm:rounded-xl sm:px-4 sm:py-3 sm:text-xs sm:tracking-[0.14em] ${reportClass}`}>{reportLabel}</Link>}</div>; }
function Badge({ label, className = "" }: { label: string; className?: string }) { return <span className={`rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-[0.1em] text-white/60 sm:px-3 sm:py-1.5 sm:text-[10px] sm:tracking-[0.14em] ${className}`}>{label}</span>; }
function InfoCard({ label, value, note }: { label: string; value: string; note?: string }) { return <div className="h-full rounded-lg border border-white/10 bg-black/30 p-3 sm:rounded-xl sm:p-4"><p className="text-[8px] font-black uppercase tracking-[0.13em] text-white/35 sm:text-[10px] sm:tracking-[0.16em]">{label}</p><p className="mt-1 break-words text-[11px] font-black leading-4 text-white/80 sm:mt-2 sm:text-sm sm:leading-5">{value}</p>{note && <p className="mt-1 text-xs text-white/70">{note}</p>}</div>; }
function Fact({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-white/10 bg-black/30 p-3 sm:rounded-2xl sm:p-5"><p className="text-[8px] font-black uppercase tracking-[0.13em] text-white/35 sm:text-[10px] sm:tracking-[0.16em]">{label}</p><p className="mt-1 text-sm font-black leading-5 text-white/80 sm:mt-2 sm:text-base">{value}</p></div>; }
function LinkButton({ href, label }: { href: string; label: string }) { return <Link href={href} className="rounded-xl border border-white/10 bg-black/35 px-3 py-2.5 text-xs font-black text-white/75 transition hover:bg-white/10 hover:text-white sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm">{label}</Link>; }
