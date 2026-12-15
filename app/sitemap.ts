import { hasPlayerStats } from "@/lib/season-reports";
import type { MetadataRoute } from "next";
import { districts } from "../data/districts";
import { getSchools } from "../lib/schools";
import { getDynamicGames } from "../lib/dynamic-games";
import { getArticles } from "../lib/articles";
import { getPlayerSeasonStats } from "../lib/player-stats";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://varsityvue.com";
  const schools = getSchools();
  const games = await getDynamicGames();
  const articles = getArticles();

  const featuredSchools = schools.filter((school) => school.status === "pilot");
  const featuredSchoolSlugs = new Set(featuredSchools.map((school) => school.slug));
  const featuredDistrictIds = new Set(
    districts
      .filter((district) => district.status === "pilot")
      .map((district) => district.id)
  );
  const schoolDistrictBySlug = new Map(
    schools.map((school) => [school.slug, school.districtId])
  );
  const verifiedPlayers = getPlayerSeasonStats(2026).filter(
    (player) =>
      hasPlayerStats(player) &&
      featuredSchoolSlugs.has(player.schoolSlug)
  );
  const districtIdsWithVerifiedStats = new Set(
    verifiedPlayers
      .map((player) => schoolDistrictBySlug.get(player.schoolSlug))
      .filter((districtId): districtId is string => Boolean(districtId))
  );

  const staticRoutes = [
    "",
    "/schools",
    "/districts",
    "/games",
    "/coverage",
    "/stats",
    "/legacy",
    "/about",
    "/add-to-home-screen",
    "/contact",
    "/submit",
    "/school-request",
    "/sponsor-inquiry",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    changeFrequency: "daily" as const,
    priority: route === "" ? 1.0 : 0.8,
  }));

  const schoolRoutes = featuredSchools.map((school) => ({
    url: `${baseUrl}/schools/${school.slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  const schoolScheduleRoutes = featuredSchools.map((school) => ({
    url: `${baseUrl}/schools/${school.slug}/schedule`,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const schoolRosterRoutes = featuredSchools.map((school) => ({
    url: `${baseUrl}/schools/${school.slug}/roster`,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const districtRoutes = districts
    .filter((district) => district.status === "pilot")
    .map((district) => ({
      url: `${baseUrl}/districts/${district.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  const gameRoutes = games
    .filter(
      (game) =>
        game.gameType !== "scrimmage" &&
        game.gameType !== "bye" &&
        game.status !== "scheduled" &&
        game.status !== "cancelled" &&
        game.status !== "postponed" &&
        ((game.homeSchoolSlug && featuredSchoolSlugs.has(game.homeSchoolSlug)) ||
          (game.awaySchoolSlug && featuredSchoolSlugs.has(game.awaySchoolSlug)))
    )
    .map((game) => ({
      url: `${baseUrl}/games/${game.id}`,
      changeFrequency: "daily" as const,
      priority: 0.85,
    }));

  const playerRoutes = verifiedPlayers.map((player) => ({
    url: `${baseUrl}/players/${player.playerId}`,
    changeFrequency: "weekly" as const,
    priority: 0.75,
  }));

  const districtStatRoutes = districts
    .filter(
      (district) =>
        featuredDistrictIds.has(district.id) &&
        districtIdsWithVerifiedStats.has(district.id)
    )
    .map((district) => ({
      url: `${baseUrl}/stats/districts/${district.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.75,
    }));

  const articleRoutes = articles.map((article) => {
    const publishedAt = new Date(article.publishedAt);
    const hasValidPublishedAt = !Number.isNaN(publishedAt.getTime());

    return {
      url: `${baseUrl}/coverage/${article.slug}`,
      ...(hasValidPublishedAt ? { lastModified: publishedAt } : {}),
      changeFrequency: "weekly" as const,
      priority: 0.75,
    };
  });

  return [
    ...staticRoutes,
    ...schoolRoutes,
    ...schoolScheduleRoutes,
    ...schoolRosterRoutes,
    ...districtRoutes,
    ...gameRoutes,
    ...playerRoutes,
    ...districtStatRoutes,
    ...articleRoutes,
  ];
}
