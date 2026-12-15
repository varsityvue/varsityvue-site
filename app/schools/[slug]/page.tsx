import ScoreFreshnessBoundary from "@/components/ScoreFreshnessBoundary";
import { compareGameChronology } from "@/lib/recent-results";
import { completePostseasonStanding } from "@/lib/playoff-record-presentation";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import type { SchoolTheme } from "../../../types/school-theme";
import type { MediaLinkType } from "@/types/platform";
import { getSchoolBySlug } from "@/lib/schools";
import { getDynamicGames } from "@/lib/dynamic-games";
import { getDistrictById } from "@/lib/districts";
import { getStandingsForDistrictIdFromGames } from "@/lib/standings";
import { createPublicReadClient, readPublicClaims } from "@/lib/supabase/server";
import { getSchoolBroadcastLinks } from "@/data/school-broadcasts";
import FeaturedAthlete from "@/components/FeaturedAthlete";
import SchoolHero from "../../../components/SchoolHero";
import UpcomingSchedulePreview from "../../../components/UpcomingSchedulePreview";
import RecentScores from "../../../components/RecentScores";
import StandingsTable from "../../../components/StandingsTable";
import SchoolSubnav from "../../../components/SchoolSubnav";
import SchoolSeasonPulse from "../../../components/SchoolSeasonPulse";
import SchoolGameNight from "@/components/SchoolGameNight";
import { isTeamHubV2Pilot, getHubGameFocus } from "@/lib/team-hub-pilot";
import SchoolCoverage from "@/components/SchoolCoverage";
import SchoolTeamLeaders from "@/components/SchoolTeamLeaders";
import RivalryWatch from "../../../components/RivalryWatch";
import TeamFeedCard from "@/components/TeamFeedCard";
import { getFeedPosts, isTeamFeedEnabled } from "@/lib/team-feed";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const school = getSchoolBySlug(slug);
  if (!school) return { title: "Page Not Found" };
  return { title: `${school.fullName} Football Hub`, description: `${school.fullName} schedules, scores, standings, roster, player statistics, district information, game coverage, and football updates on VarsityVue.`, alternates: { canonical: `/schools/${school.slug}` }, robots: school.status === "pilot" ? { index: true, follow: true } : { index: false, follow: true } };
}

export default async function SchoolPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ followed?: string; unfollowed?: string; finishFollow?: string; followError?: string }> }) {
  const { slug } = await params;
  const followParams = await searchParams;
  const school = getSchoolBySlug(slug);
  if (!school) notFound();
  const teamHubV2Pilot = isTeamHubV2Pilot(school.slug);
  const feedEnabled = isTeamFeedEnabled(school.slug);
  const feedPreview = feedEnabled ? await getFeedPosts(school.id, undefined, 2).catch(() => null) : null;
  const district = getDistrictById(school.districtId);
  const districtSlug = district?.slug ?? school.districtId;
  const theme: SchoolTheme = { primary: school.colors.primary, secondary: school.colors.secondary, accent: school.colors.accent };
  const dynamicGames = await getDynamicGames();
  const gameFocus = getHubGameFocus(dynamicGames, slug);
  const focusedGame = teamHubV2Pilot ? gameFocus.featured : undefined;
  const recentScores = dynamicGames
    .filter((game) => game.id !== focusedGame?.id && game.status === "final" && (game.homeSchoolSlug === slug || game.awaySchoolSlug === slug))
    .sort((a, b) => compareGameChronology(b, a))
    .slice(0, 3);
  const standings = getStandingsForDistrictIdFromGames(school.districtId, dynamicGames).map(row => completePostseasonStanding(row, dynamicGames, row.schoolSlug)!);
  const broadcastLinks = getSchoolBroadcastLinks(school.slug);
  const hasOfficialLinks = Boolean(school.officialWebsite || school.facebookUrl || school.instagramUrl || school.xUrl);
  const officialProfiles = [school.officialWebsite, school.facebookUrl, school.instagramUrl, school.xUrl].filter((url): url is string => Boolean(url));
  const schoolUrl = `https://varsityvue.com/schools/${school.slug}`;

  let canManageRoster = false;
  let isFollowing = false;
  const supabase = await createPublicReadClient();
  const { data: claimsData, error: claimsError } = await readPublicClaims();
  const userId = claimsData?.claims?.sub;
  let followFailed = Boolean(claimsError);
  if (userId) {
    const [{ data: adminRole }, { data: coachAssignment }, { data: schoolFollow, error: followError }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle().retry(false),
      supabase.from("contributor_school_assignments").select("school_slug").eq("user_id", userId).eq("school_slug", school.slug).eq("assignment_role", "coach").eq("active", true).maybeSingle().retry(false),
      supabase.from("school_follows").select("school_slug").eq("user_id", userId).eq("school_slug", school.slug).maybeSingle().retry(false),
    ]);
    canManageRoster = Boolean(adminRole || coachAssignment);
    isFollowing = Boolean(schoolFollow);
    followFailed = Boolean(followError);
  }

  const schoolSchema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "SportsTeam", "@id": `${schoolUrl}#team`, name: school.fullName, alternateName: school.name, sport: "Football", url: schoolUrl, ...(officialProfiles.length ? { sameAs: officialProfiles } : {}), ...(school.headCoach ? { coach: { "@type": "Person", name: school.headCoach } } : {}), location: { "@type": "Place", name: school.stadium ?? `${school.name} football stadium`, ...(school.stadiumAddress ? { address: { "@type": "PostalAddress", streetAddress: school.stadiumAddress, addressRegion: "TX", addressCountry: "US" } } : {}) }, ...(district ? { memberOf: { "@type": "SportsOrganization", name: district.name, url: `https://varsityvue.com/districts/${district.slug}` } } : {}), publisher: { "@type": "Organization", "@id": "https://varsityvue.com/#organization", name: "VarsityVue", url: "https://varsityvue.com" } },
      { "@type": "BreadcrumbList", "@id": `${schoolUrl}#breadcrumb`, itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: "https://varsityvue.com/" }, { "@type": "ListItem", position: 2, name: "Schools", item: "https://varsityvue.com/schools" }, { "@type": "ListItem", position: 3, name: school.fullName, item: schoolUrl }] },
    ],
  };

  return (
    <main className="min-h-screen bg-[var(--vv-bg)] text-white">
      <ScoreFreshnessBoundary games={dynamicGames.filter(g => g.homeSchoolSlug === slug || g.awaySchoolSlug === slug)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schoolSchema) }} />
      <SchoolHero enhanced={teamHubV2Pilot} followUnavailable={followFailed} school={school} games={dynamicGames} isAuthenticated={Boolean(userId)} isFollowing={isFollowing} finishFollowing={Boolean(userId) && !isFollowing && followParams.finishFollow === school.slug} followMessage={isFollowing && followParams.followed === school.slug ? `You’re now following ${school.name}.` : !isFollowing && followParams.unfollowed === school.slug ? `You are no longer following ${school.name}.` : Boolean(userId) && !isFollowing && followParams.finishFollow === school.slug ? followParams.followError === "1" ? "Authentication succeeded, but the follow still needs your confirmation." : `Authentication succeeded. Select Finish Following to follow ${school.name}.` : ""} />
      <SchoolSubnav schoolSlug={school.slug} districtSlug={districtSlug} theme={theme} />
      {canManageRoster ? <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6 lg:px-8"><div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300/15 bg-amber-300/[0.07] px-3 py-2.5 sm:px-4"><div className="min-w-0"><p className="text-[8px] font-black uppercase tracking-[0.14em] text-amber-100/55">Team Management</p><p className="mt-0.5 text-xs font-black leading-4 text-amber-50 sm:text-sm sm:leading-5">You can manage {school.name}&apos;s 2026 roster.</p></div><Link href={`/manage-roster?school=${encodeURIComponent(school.slug)}`} className="shrink-0 rounded-lg border border-amber-200/15 bg-amber-200/10 px-3 py-2 text-[9px] font-black uppercase tracking-[0.1em] text-amber-50 transition hover:bg-amber-200/15 sm:text-[10px]">Manage Roster →</Link></div></div> : null}
      <div className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6 sm:pt-6 lg:px-8">{teamHubV2Pilot ? <SchoolGameNight school={school} focus={gameFocus} games={dynamicGames} /> : <SchoolSeasonPulse schoolSlug={school.slug} theme={theme} />}</div>
      <FeaturedAthlete school={school} season={2026} />
      {feedEnabled && <section className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6 lg:px-8" aria-label="Team Feed preview"><div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-white/65">{school.name} {school.mascot}</p><h2 className="mt-1 text-2xl font-black">Team Feed</h2></div><Link className="text-sm font-bold text-white/80 transition hover:text-white focus-visible:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70" href={`/schools/${school.slug}/feed`}>View Team Feed →</Link></div><p className="mt-2 text-sm leading-6 text-white/70">Game graphics, photos and quick updates from around the team.</p>{feedPreview?.posts.length ? <div className="mt-4 grid gap-4 md:grid-cols-2">{feedPreview.posts.map(post => <TeamFeedCard key={post.id} post={post} enhanced={teamHubV2Pilot} schoolSlug={school.slug} />)}</div> : <p className="mt-3 rounded-xl border border-white/10 p-4 text-sm text-white/60">{feedPreview ? "Team Feed is just getting started. VarsityVue graphics and game-night media will appear here." : "Team Feed is temporarily unavailable. Schedules and team information remain available."}</p>}</section>}
      {teamHubV2Pilot && <div className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6 lg:px-8"><SchoolCoverage schoolSlug={school.slug} enhanced /></div>}
      <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        <div className="min-w-0 space-y-5 sm:space-y-6">
          {recentScores.length > 0 && <RecentScores compact={teamHubV2Pilot} earlier={teamHubV2Pilot && focusedGame?.status === "final"} scores={recentScores} theme={theme} schoolSlug={slug} />}
          <SchoolTeamLeaders schoolSlug={school.slug} season={2026} primaryColor={theme.primary} secondaryColor={theme.secondary} />
          <UpcomingSchedulePreview schoolSlug={school.slug} theme={theme} />
          {broadcastLinks.length > 0 && <section className="rounded-[1.35rem] border p-4 shadow-2xl sm:rounded-[1.75rem] sm:p-6" style={{ borderColor: `${theme.primary}55`, background: "linear-gradient(135deg, rgba(255,255,255,0.055), rgba(0,0,0,0.94) 48%, rgba(0,0,0,1))", boxShadow: `inset 4px 0 0 ${theme.primary}, 0 18px 50px rgba(0,0,0,0.45)` }}><p className="text-[8px] font-black uppercase tracking-[0.2em] text-white/45 sm:text-xs sm:tracking-[0.28em]">Game Night Links</p><h2 className="mt-1.5 text-lg font-black text-white sm:mt-2 sm:text-2xl">Watch or listen live</h2><p className="mt-2 max-w-3xl text-xs leading-5 text-white/50 sm:text-sm sm:leading-6">Official and local broadcast destinations for {school.name} football. Game-specific options also appear on matchup cards when available.</p><div className="mt-4 grid gap-2 sm:grid-cols-2 sm:gap-3">{broadcastLinks.map((link) => <a key={`${link.type}:${link.url}`} href={link.url} target="_blank" rel="noreferrer" className="group flex items-center gap-3 rounded-xl border border-white/10 bg-black/35 px-3 py-3 transition hover:border-white/20 hover:bg-white/[0.07] sm:px-4 sm:py-4"><BroadcastTypeIcon type={link.type} /><div className="min-w-0 flex-1"><p className="text-[8px] font-black uppercase tracking-[0.14em] text-white/35">{link.type === "radio" ? "Listen" : "Watch"}{link.scope === "home" ? " · Home games" : " · All games"}</p><p className="mt-1 truncate text-sm font-black text-white sm:text-base">{link.label}</p></div><ChevronRightIcon /></a>)}</div></section>}
          {standings.length > 0 ? <StandingsTable standings={standings} theme={theme} currentSchoolSlug={school.slug} districtHref={`/districts/${districtSlug}`} coverageIncomplete={school.status === "planned"} /> : null}
          {!teamHubV2Pilot && <SchoolCoverage schoolSlug={school.slug} />}
        </div>
        <div className="mt-5 grid min-w-0 gap-4 sm:mt-6 sm:gap-5 lg:grid-cols-2">
          <section className="rounded-[1.35rem] border p-4 shadow-2xl sm:rounded-[1.75rem] sm:p-6" style={{ borderColor: `${theme.primary}55`, background: "linear-gradient(135deg, rgba(255,255,255,0.055), rgba(0,0,0,0.94) 48%, rgba(0,0,0,1))", boxShadow: `inset 4px 0 0 ${theme.primary}, 0 18px 50px rgba(0,0,0,0.45)` }}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[8px] font-black uppercase tracking-[0.2em] text-white/45 sm:text-xs sm:tracking-[0.28em]">Program Information</p><h2 className="mt-1.5 text-lg font-black text-white sm:mt-2 sm:text-2xl">{school.fullName}</h2></div>{hasOfficialLinks && <span className="shrink-0 text-[8px] font-black uppercase tracking-[0.1em] text-white/30 sm:text-[9px] sm:tracking-[0.12em]">Official</span>}</div><div className="mt-3 grid grid-cols-2 gap-1.5 sm:mt-4 sm:gap-3"><SnapshotTile label="Region" value={`Region ${school.uilRegion}`} />{school.stadium && <SnapshotTile label="Stadium" value={school.stadium} />}{school.stadiumCapacity && <SnapshotTile label="Capacity" value={school.stadiumCapacity.toLocaleString()} />}{school.stateTitles !== undefined && <SnapshotTile label="State Titles" value={school.stateTitles.toString()} />}</div>{hasOfficialLinks && <div className="mt-4 flex flex-wrap gap-1.5 sm:mt-5 sm:gap-2">{school.officialWebsite && <a href={school.officialWebsite} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-[0.1em] text-white/60 transition hover:bg-white/10 hover:text-white sm:rounded-xl sm:px-3 sm:py-2 sm:text-[10px] sm:tracking-[0.12em]">School Website</a>}{school.facebookUrl && <a href={school.facebookUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-[0.1em] text-white/60 transition hover:bg-white/10 hover:text-white sm:rounded-xl sm:px-3 sm:py-2 sm:text-[10px] sm:tracking-[0.12em]">Facebook</a>}{school.instagramUrl && <a href={school.instagramUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-[0.1em] text-white/60 transition hover:bg-white/10 hover:text-white sm:rounded-xl sm:px-3 sm:py-2 sm:text-[10px] sm:tracking-[0.12em]">Instagram</a>}{school.xUrl && <a href={school.xUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-[0.1em] text-white/60 transition hover:bg-white/10 hover:text-white sm:rounded-xl sm:px-3 sm:py-2 sm:text-[10px] sm:tracking-[0.12em]">X / Twitter</a>}</div>}</section>
          <RivalryWatch schoolSlug={school.slug} />
        </div>
        <section className="mt-5 rounded-[1.35rem] border border-white/10 bg-white/[0.045] p-4 shadow-2xl sm:mt-6 sm:rounded-[1.75rem] sm:p-6"><p className="text-[8px] font-black uppercase tracking-[0.2em] text-white/45 sm:text-xs sm:tracking-[0.28em]">Help Build the Hub</p><h2 className="mt-1.5 text-lg font-black text-white sm:mt-2 sm:text-2xl">Know something we should add or correct?</h2><p className="mt-2 max-w-3xl text-xs leading-5 text-white/55 sm:mt-3 sm:text-sm sm:leading-6">VarsityVue grows through verified schedules, results, rosters, stats, historical information, and local knowledge. Send us a correction, source, or program update and we&apos;ll review it.</p><Link href="/submit" className="mt-4 inline-flex rounded-lg border border-white/15 bg-white/10 px-4 py-2.5 text-[10px] font-black uppercase tracking-[0.12em] text-white/75 transition hover:bg-white/15 hover:text-white sm:mt-5 sm:rounded-xl sm:px-5 sm:py-3 sm:text-xs sm:tracking-[0.16em]">Submit an Update →</Link></section>
      </div>
    </main>
  );
}

function BroadcastTypeIcon({ type }: { type: MediaLinkType }) {
  if (type === "radio") return <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white/65 sm:h-10 sm:w-10"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8.5 16.5h7"/><path d="M10 16.5 8.5 21"/><path d="M14 16.5l1.5 4.5"/><circle cx="12" cy="10" r="2"/><path d="M7.8 5.8a6 6 0 0 0 0 8.4M16.2 5.8a6 6 0 0 1 0 8.4M4.9 2.9a10 10 0 0 0 0 14.2M19.1 2.9a10 10 0 0 1 0 14.2"/></svg></span>;
  return <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white/65 sm:h-10 sm:w-10"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="13" rx="2"/><path d="m10 9 5 2.5-5 2.5Z"/><path d="M9 21h6"/></svg></span>;
}

function ChevronRightIcon() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-white/35 transition group-hover:translate-x-0.5 group-hover:text-white/75" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>;
}

function SnapshotTile({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-lg border border-white/10 bg-black/35 p-2.5 sm:rounded-2xl sm:p-4"><p className="text-[7px] font-black uppercase tracking-[0.12em] text-white/35 sm:text-[9px] sm:tracking-[0.16em]">{label}</p><p className="mt-1 break-words text-[11px] font-black leading-4 text-white sm:mt-1.5 sm:text-sm">{value}</p></div>;
}
