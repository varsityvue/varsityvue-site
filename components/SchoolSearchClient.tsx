"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { School } from "@/types/platform";
import ProgramLogo from "./ProgramLogo";

export default function SchoolSearchClient({ schools, compact = false }: { schools: School[]; compact?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const sortedSchools = useMemo(
    () => [...schools].sort((a, b) => a.name.localeCompare(b.name)),
    [schools],
  );

  const filteredSchools = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return sortedSchools.slice(0, 9);

    return sortedSchools
      .filter((school) => {
        const haystack = [
          school.name,
          school.fullName,
          school.mascot,
          school.abbreviation,
          school.badgeLabel,
          school.badgeSubtext,
          school.districtId,
          school.coverageMarket,
          school.stadium,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return haystack.includes(search);
      })
      .slice(0, 12);
  }, [query, sortedSchools]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    const firstResult = filteredSchools[0];
    if (firstResult) router.push(`/schools/${firstResult.slug}`);
  }

  const hasQuery = query.trim().length > 0;

  return (
    <aside className={compact ? "space-y-1" : "rounded-[1.35rem] border border-white/10 bg-white/[0.045] p-3.5 shadow-2xl sm:rounded-[2rem] sm:p-6"}>
      <div className={compact ? "sr-only" : "flex items-start justify-between gap-4"}>
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.22em] text-white/45 sm:text-xs sm:tracking-[0.3em]">
            Find Your Program
          </p>
          <h2 className="mt-1.5 text-[1.55rem] font-black leading-[1.05] tracking-tight text-white sm:mt-2 sm:text-3xl">
            School Lookup
          </h2>
        </div>

        <div className="hidden rounded-full border border-white/10 bg-black/35 px-3 py-2 text-[10px] font-black uppercase tracking-[0.16em] text-white/45 sm:block">
          Live Hubs
        </div>
      </div>

      <div className={compact ? "" : "mt-4 sm:mt-6"}>
        <label htmlFor="home-school-search" className="sr-only">
          Search live VarsityVue school hubs
        </label>
        <div className="relative"><Search aria-hidden="true" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/50" />
        <input
          id="home-school-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={compact ? "Find your school or team" : "School, mascot, district, or stadium..."}
          autoComplete="off"
          className="w-full rounded-xl border border-white/10 bg-black/55 pl-10 pr-3.5 py-2.5 text-sm font-bold text-white outline-none transition placeholder:text-white/35 focus:border-white/35 focus:bg-black/75 focus-visible:ring-2 focus-visible:ring-white/70 sm:pl-10 sm:pr-4 sm:py-3"
        /></div>

        <div className={compact && !hasQuery ? "hidden" : "mt-2.5 flex items-center justify-between gap-4 text-[10px] font-bold text-white/40 sm:mt-3 sm:text-xs"}>
          <span aria-live="polite">
            {hasQuery
              ? `${filteredSchools.length} result${filteredSchools.length === 1 ? "" : "s"} found`
              : `Explore ${schools.length} Texas high school programs`}
          </span>
          {filteredSchools.length > 0 && (
            <span className="hidden sm:inline">Press Enter for first result</span>
          )}
        </div>
      </div>

      <div className={compact && !hasQuery ? "hidden" : "mt-3.5 max-h-[420px] overflow-y-auto pr-1 sm:mt-5"}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
          {filteredSchools.length > 0 ? (
            filteredSchools.map((school, index) => (
              <Link
                key={school.id}
                href={`/schools/${school.slug}`}
                className={`group min-w-0 rounded-xl border border-white/10 bg-black/35 p-2.5 text-center transition-all duration-300 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:rounded-2xl sm:p-4 ${!hasQuery && index >= 6 ? "hidden sm:block" : ""}`}
              >
                <div className="flex justify-center">
                  <ProgramLogo school={school} size="xs" className={compact ? "!h-12 !w-12 !rounded-lg !p-1 !shadow-none" : ""} />
                </div>
                <p className="mt-2 truncate text-[10px] font-black uppercase leading-tight tracking-[-0.01em] text-white sm:mt-3">
                  {school.name}
                </p>
                <p className="mt-0.5 truncate text-[9px] font-semibold leading-tight tracking-[0.02em] text-white/45 sm:mt-1 sm:text-[10px]">
                  {school.mascot}
                </p>
              </Link>
            ))
          ) : (
            <div className="col-span-2 rounded-xl border border-white/10 bg-black/35 p-5 text-center sm:col-span-3 sm:rounded-2xl sm:p-6">
              <p className="text-sm font-black text-white">No matching schools found.</p>
              <p className="mt-2 text-sm text-white/45">
                Try another school name, mascot, district, or stadium.
              </p>
              <Link
                href="/school-request"
                className="mt-4 inline-flex text-xs font-black uppercase tracking-[0.14em] text-white/70 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                Request a School →
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className={compact ? "flex justify-end" : "mt-3.5 flex justify-end sm:mt-5"}>
        <Link
          href="/schools"
          className={compact ? "inline-flex min-h-11 items-center px-1 text-xs font-semibold text-white/75 hover:text-white focus-visible:ring-2 focus-visible:ring-white" : "inline-flex rounded-full border border-white/10 bg-black/35 px-3.5 py-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-white/60 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:px-4 sm:py-2 sm:text-xs sm:tracking-[0.16em]"}
        >
          {compact ? "Browse all schools →" : "View All Live Hubs →"}
        </Link>
      </div>
    </aside>
  );
}
