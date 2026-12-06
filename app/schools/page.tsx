import ScoreFreshnessBoundary from "@/components/ScoreFreshnessBoundary";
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
      <ScoreFreshnessBoundary games={games} />
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-4 sm:px-8 sm:pt-6">
        <h1 className="mb-3 text-2xl font-black tracking-tight sm:mb-4 sm:text-3xl">Teams</h1>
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
