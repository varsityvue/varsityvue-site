"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronRight, Search } from "lucide-react";
import type { DirectoryGame } from "@/lib/school-directory";
import SchoolFollowControl from "@/components/SchoolFollowControl";
import type { UILClassification } from "@/types/platform";
import {
  getSchoolLogoPath,
  getDirectoryLogoFrameStyle,
  getSchoolLogoImageStyle,
} from "@/data/school-logos";

export type DirectorySchool = {
  featured: boolean;
  slug: string;
  name: string;
  fullName: string;
  mascot: string;
  abbreviation?: string;
  badgeLabel?: string;
  districtId: string;
  stadium?: string;
  game?: DirectoryGame;
  classification: UILClassification;
  colors: {
    primary: string;
    secondary: string;
  };
};

export type ScoreboardTeam = {
  slug: string;
  name: string;
  mascot?: string;
  abbreviation?: string;
  colors?: DirectorySchool["colors"];
  game?: DirectoryGame;
};

type ClassificationFilter = "all" | "1A" | "2A" | "3A" | "4A" | "5A" | "6A";

const classificationFilters: ClassificationFilter[] = ["all", "1A", "2A", "3A", "4A", "5A", "6A"];

function formatClassification(classification: UILClassification) {
  if (!classification.division) return classification.conference;

  return `${classification.conference} Division ${classification.division === "D1" ? "I" : "II"}`;
}

function formatDistrictName(districtId: string) {
  if (districtId === "opponent") return "";
  const match = districtId.match(/district-(\d+)/i);

  if (match?.[1]) return `District ${match[1]}`;

  return districtId
    .replaceAll("-", " ")
    .replace("d1", "Division I")
    .replace("d2", "Division II")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getClassificationCount(
  schools: DirectorySchool[],
  classification: ClassificationFilter,
  additionalCount = 0,
) {
  if (classification === "all") return schools.length + additionalCount;

  return schools.filter((school) => school.classification.conference === classification).length;
}

type DirectoryFollowProps = {
  isAuthenticated: boolean;
  followedSchoolSlugs: string[];
  followLoadFailed: boolean;
};

export default function SchoolDirectory({
  schools,
  additionalTeams = [],
  ...followProps
}: { schools: DirectorySchool[]; additionalTeams?: ScoreboardTeam[] } & DirectoryFollowProps) {
  const [search, setSearch] = useState("");
  const [classificationFilter, setClassificationFilter] = useState<ClassificationFilter>("all");

  const [visibleCount, setVisibleCount] = useState(24);
  const filteredSchools = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return schools.filter((school) => {
      const classification = formatClassification(school.classification);
      const district = formatDistrictName(school.districtId);

      const searchText = [
        school.name,
        school.fullName,
        school.mascot,
        school.abbreviation,
        classification,
        district,
        school.districtId,
        school.stadium,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = searchValue.length === 0 || searchText.includes(searchValue);

      const matchesClassification =
        classificationFilter === "all" || school.classification.conference === classificationFilter;

      return matchesSearch && matchesClassification;
    });
  }, [schools, search, classificationFilter]);
  const featuredSchools = filteredSchools.filter((school) => school.featured);
  const otherSchools = filteredSchools
    .filter((school) => !school.featured)
    .sort((a, b) => a.name.localeCompare(b.name));
  const query = search.trim().toLowerCase();
  const filteredTeams =
    classificationFilter === "all"
      ? additionalTeams.filter((team) =>
          [team.name, team.mascot, team.abbreviation].join(" ").toLowerCase().includes(query),
        )
      : [];

  const matches = filteredSchools.length + filteredTeams.length;
  const resetSearch = () => {
    setSearch("");
    setClassificationFilter("all");
    setVisibleCount(24);
  };

  return (
    <>
      <section aria-label="Team search" className="mb-5 sm:mb-8">
        <label htmlFor="school-directory-search" className="sr-only">
          Search by team, mascot, district, classification, or stadium
        </label>
        <div className="relative">
          <Search
            size={20}
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/65"
          />
          <input
            id="school-directory-search"
            type="search"
            placeholder="Search teams, mascots, or districts"
            autoComplete="off"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setVisibleCount(24);
            }}
            className="w-full rounded-lg border border-white/25 bg-[#202222] py-3 pl-12 pr-4 text-base text-white placeholder:text-white/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          />
        </div>
        <fieldset className="mt-2">
          <legend className="sr-only">Classification</legend>
          <div className="flex flex-wrap gap-x-1 gap-y-0.5 sm:gap-x-2">
            {classificationFilters.map((classification) => {
              const active = classificationFilter === classification;
              const count = getClassificationCount(schools, classification, additionalTeams.length);
              return (
                <button
                  key={classification}
                  type="button"
                  aria-pressed={active}
                  aria-label={`${classification === "all" ? "All classifications" : classification}, ${count} teams`}
                  onClick={() => {
                    setClassificationFilter(classification);
                    setVisibleCount(24);
                  }}
                  className="group flex min-h-11 min-w-11 items-center justify-center rounded focus-visible:outline-2 focus-visible:outline-white"
                >
                  <span
                    className={`w-full rounded-md px-1.5 py-1.5 text-sm font-bold sm:px-4 ${active ? "bg-[var(--vv-primary)] text-white" : "text-white/70 group-hover:bg-white/10 group-hover:text-white"}`}
                  >
                    {classification === "all" ? "All" : classification}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="flex items-center justify-between gap-2 border-t border-white/15 text-xs text-white/65">
          <p role="status">
            {search.trim() || classificationFilter !== "all"
              ? `${matches} of ${schools.length + additionalTeams.length} teams match`
              : `${matches} tracked teams`}
          </p>
          <Link
            href="/school-request"
            className="inline-flex min-h-11 items-center font-semibold text-white/80 underline underline-offset-4"
          >
            Request a team
          </Link>
        </div>
      </section>

      {matches === 0 && (
        <section className="rounded-lg border border-white/15 p-6 text-center">
          <h2 className="text-xl font-bold">No teams found.</h2>
          <div className="mt-2 flex flex-wrap justify-center gap-x-6">
            <button onClick={resetSearch} type="button" className="min-h-11 underline underline-offset-4">
              Clear filters
            </button>
            <Link
              href="/school-request"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Request a team
            </Link>
          </div>
        </section>
      )}

      {featuredSchools.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-xl font-black tracking-tight sm:text-2xl">Featured teams</h2>
          <SchoolCards schools={featuredSchools} {...followProps} />
        </section>
      )}
      {otherSchools.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-xl font-black tracking-tight sm:text-2xl">All teams</h2>
          <SchoolCards schools={otherSchools.slice(0, visibleCount)} {...followProps} />
          {otherSchools.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + 24)}
              className="mt-4 min-h-11 w-full rounded-lg border border-white/25 font-bold hover:bg-white/10"
            >
              Show more teams{" "}
              <span className="text-sm font-normal text-white/65">
                ({otherSchools.length - visibleCount} remaining)
              </span>
            </button>
          )}
        </section>
      )}
      {filteredTeams.length > 0 && (
        <section>
          <h2 className="text-xl font-black tracking-tight sm:text-2xl">More teams on the scoreboard</h2>
          <p className="mt-1 text-sm text-white/65">These teams appear in tracked matchups.</p>
          <div className="mt-3">
            <SchoolCards schools={filteredTeams} {...followProps} />
          </div>
        </section>
      )}
    </>
  );
}

function SchoolCards({
  schools,
  isAuthenticated,
  followedSchoolSlugs,
  followLoadFailed,
}: { schools: (DirectorySchool | ScoreboardTeam)[] } & DirectoryFollowProps) {
  return (
    <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
      {schools.map((school) => {
        const logo = getSchoolLogoPath(school.slug);
        const game = school.game;
        const hasHub = "districtId" in school;
        const destination = hasHub
          ? `/schools/${school.slug}`
          : `/games?q=${encodeURIComponent(school.name)}#all-matchups`;
        const classification = hasHub
          ? [formatClassification(school.classification), formatDistrictName(school.districtId)]
              .filter(Boolean)
              .join(" · ")
          : "Scoreboard";
        return (
          <article
            key={school.slug}
            data-team-slug={school.slug}
            className="overflow-hidden rounded-xl border border-white/15 bg-[#1c1e1e]"
            style={
              {
                "--team-color": school.colors?.primary ?? "#374151",
                "--team-trim": school.colors?.secondary ?? "#a1a1aa",
              } as CSSProperties
            }
          >
            <Link
              href={destination}
              aria-label={hasHub ? `${school.fullName} team hub` : `${school.name} scores`}
              className="group relative isolate flex min-h-[6.5rem] overflow-hidden items-center gap-3 border-l-4 border-[var(--team-color)] bg-[linear-gradient(105deg,var(--team-color)_0rem,color-mix(in_srgb,var(--team-color)_32%,#141414)_6rem,color-mix(in_srgb,var(--team-color)_19%,#181919)_100%)] px-3 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 sm:gap-4 sm:px-4"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -right-4 -z-10 w-9 -skew-x-[16deg] border-l-[3px] border-[var(--team-trim)] bg-[var(--team-color)] shadow-[-5px_0_0_var(--team-color),-8px_0_0_var(--team-trim)]"
              />
              <div
                aria-hidden="true"
                style={getDirectoryLogoFrameStyle(school.slug)}
                className="relative flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/20 bg-[#121212]/80 p-1.5"
              >
                {logo ? (
                  <Image
                    width={72}
                    height={72}
                    src={logo}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    style={getSchoolLogoImageStyle(school.slug, "directory")}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-base font-black tracking-tight text-white">
                    {(hasHub && school.badgeLabel) ||
                      school.abbreviation ||
                      school.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--team-trim)]" />
              </div>
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <p className="mb-1 text-[0.6875rem] font-bold leading-tight tracking-wide text-white/80">
                  {classification}
                </p>
                <h3 className="text-[1.5rem] font-black leading-[1.05] tracking-[-0.04em] text-white group-hover:underline">
                  {school.name}
                </h3>
                {school.mascot && (
                  <p className="mt-1 text-sm font-semibold leading-tight text-white/90">{school.mascot}</p>
                )}
              </div>
              <ChevronRight
                size={22}
                aria-hidden="true"
                className="shrink-0 rounded-full bg-[#191919] p-0.5 text-white"
              />
            </Link>
            {(game || hasHub) && (
              <div className="flex flex-wrap items-center justify-between gap-x-2 border-t border-white/10 px-3 py-1 sm:px-4">
                {game ? (
                  <Link
                    prefetch={false}
                    href={`/games/${game.id}`}
                    aria-label={`${school.name} ${game.matchup}, ${game.label}, ${game.detail}. Game Center`}
                    className="group min-w-[9rem] flex-1 rounded py-2 leading-tight focus-visible:outline-2"
                  >
                    <span
                      className={`block text-[0.625rem] font-bold uppercase tracking-[0.12em] ${game.live ? "text-emerald-200" : "text-white/65"}`}
                    >
                      {game.label}
                    </span>
                    <span className="mt-0.5 block break-words text-sm font-bold group-hover:underline">
                      {game.matchup} <ArrowRight aria-hidden="true" size={13} className="inline" />
                    </span>
                    <span className="mt-0.5 block text-xs text-white/75">{game.detail}</span>
                  </Link>
                ) : (
                  <Link
                    href={`/schools/${school.slug}/schedule`}
                    className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
                  >
                    Team schedule
                  </Link>
                )}
                {hasHub && (
                  <div className="max-w-full py-1 [&_button]:min-h-11">
                    {followLoadFailed ? (
                      <p role="alert" className="max-w-36 text-xs text-amber-100">
                        Follow status unavailable. Reload to try again.
                      </p>
                    ) : (
                      <SchoolFollowControl
                        schoolName={school.name}
                        schoolSlug={school.slug}
                        isAuthenticated={isAuthenticated}
                        isFollowing={followedSchoolSlugs.includes(school.slug)}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
