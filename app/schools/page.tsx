import type { Metadata } from "next";
import { getScoreboardTeamIdentity } from "@/data/scoreboard-team-identities";
import { createPublicReadClient, readPublicClaims } from "@/lib/supabase/server";

import { getSchools } from "@/lib/schools";
import { getDirectoryGames, getTrackedDirectorySchools } from "@/lib/school-directory";
import { getDynamicGames } from "@/lib/dynamic-games";
import SchoolDirectory, {
  type DirectorySchool,
  type ScoreboardTeam,
} from "../../components/SchoolDirectory";

const title = "Texas High School Football Team Directory";
const description =
  "Search live VarsityVue team hubs for Texas high school football schedules, scores, standings, districts, and game-day information.";

export const metadata: Metadata = {
  title,
  description,
  alternates: {
    canonical: "/schools",
  },
  openGraph: {
    title: `${title} | VarsityVue`,
    description,
    url: "/schools",
    type: "website",
    images: [
      {
        url: "/schools/opengraph-image",
        width: 1200,
        height: 630,
        alt: "VarsityVue Texas high school football team directory",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${title} | VarsityVue`,
    description,
    images: ["/schools/twitter-image"],
  },
};

export default async function SchoolsPage() {
  const [games, { data: claims, error: claimsError }] = await Promise.all([
    getDynamicGames(),
    readPublicClaims(),
  ]);
  const userId = claims?.claims?.sub;
  const liveSchools = getTrackedDirectorySchools(getSchools(), games);
  const directoryGames = getDirectoryGames(games);
  const followedSchoolSlugs: string[] = [];
  let followLoadFailed = Boolean(claimsError);
  if (userId) {
    const supabase = await createPublicReadClient();
    const { data: follows, error } = await supabase
      .from("school_follows")
      .select("school_slug")
      .eq("user_id", userId)
      .in(
        "school_slug",
        liveSchools.map((school) => school.slug),
      )
      .retry(false);
    followLoadFailed = Boolean(error);
    if (!error) followedSchoolSlugs.push(...(follows ?? []).map((row) => row.school_slug));
  }
  const knownSlugs = new Set(liveSchools.map((school) => school.slug));
  const teamsBySlug = new Map<string, ScoreboardTeam>();
  for (const game of games) {
    const sides = [
      [game.awaySchoolSlug, game.awayTeam],
      [game.homeSchoolSlug, game.homeTeam],
    ] as const;
    for (const [slug, name] of sides) {
      if (
        !slug ||
        !name ||
        knownSlugs.has(slug) ||
        teamsBySlug.has(slug) ||
        ["bye", "opponent", "special-event"].includes(slug)
      )
        continue;
      const identity = getScoreboardTeamIdentity(name);
      teamsBySlug.set(slug, {
        slug,
        name,
        mascot: identity?.mascot,
        abbreviation: identity?.abbreviation,
        colors: identity ? { primary: identity.primary, secondary: identity.secondary } : undefined,
        game: directoryGames.get(slug),
      });
    }
  }
  const additionalTeams = [...teamsBySlug.values()].sort((a, b) => a.name.localeCompare(b.name));
  const directorySchools: DirectorySchool[] = liveSchools.map((school) => ({
    slug: school.slug,
    name: school.name,
    fullName: school.fullName,
    mascot: school.mascot,
    abbreviation: school.abbreviation,
    badgeLabel: school.badgeLabel,
    districtId: school.districtId,
    stadium: school.stadium,
    game: directoryGames.get(school.slug),
    classification: school.classification,
    colors: {
      primary: school.colors.primary,
      secondary: school.colors.secondary,
    },
    featured: school.status === "pilot",
  }));
  return (
    <main className="min-h-screen bg-[#101111] text-white">
      <div className="border-b border-black/15 bg-[var(--vv-accent-soft)] text-[#1e1b19]">
        <header className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-10">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[var(--vv-primary)]">
            <span aria-hidden="true" className="h-0.5 w-6 bg-current" />
            Texas high school football
          </div>
          <h1 className="text-[clamp(2.4rem,6vw,4.5rem)] font-black leading-none tracking-[-0.055em]">
            Find your team
          </h1>
        </header>
      </div>
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-4 sm:px-8 sm:pt-6">
        <SchoolDirectory
          schools={directorySchools}
          additionalTeams={additionalTeams}
          isAuthenticated={Boolean(userId)}
          followedSchoolSlugs={followedSchoolSlugs}
          followLoadFailed={followLoadFailed}
        />
      </div>
    </main>
  );
}
