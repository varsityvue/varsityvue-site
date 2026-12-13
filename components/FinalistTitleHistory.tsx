import { Trophy } from "lucide-react";

// UIL football championships across all classifications, entering the 2026 finals.
// https://www.uiltexas.org/football/all-time-appearances
// https://www.uiltexas.org/historical-archives/athletics/archives/football/champions.html
const titleSeasons: Partial<Record<string, readonly number[]>> = {
  windthorst: [1996, 2003, 2020],
  bremond: [1981, 2014, 2015, 2016],
  muenster: [2017, 2024, 2025],
  shiner: [1986, 2004, 2020, 2021],
  gunter: [2016, 2019, 2022, 2023, 2024],
  columbus: [2024],
  canadian: [2007, 2008, 2014, 2015, 2020],
  jefferson: [1986],
  brock: [2015],
  robinson: [],
  lindale: [],
  stephenville: [1993, 1994, 1998, 1999, 2012, 2021, 2025],
};

export default function FinalistTitleHistory({ slug, final }: { slug?: string; final: boolean }) {
  const years = slug ? titleSeasons[slug] : undefined;
  if (!years) return null;
  if (!years.length) {
    return <p className="mt-1.5 text-xs font-semibold text-white/80">{final ? "Entered final with 0 UIL titles" : "Seeking first UIL title"}</p>;
  }
  const yearList = years.length === 1 ? years[0] : `${years.slice(0, -1).join(", ")} & ${years.at(-1)}`;
  return (
    <div className="mt-1.5 text-xs">
      <p className="flex flex-wrap items-center gap-x-1 max-[360px]:gap-x-0.5 font-semibold text-white/85">
        <span aria-hidden="true" className="inline-flex gap-px max-[360px]:gap-0 text-amber-300">
          {years.map(year => <Trophy key={year} size={12} strokeWidth={2} />)}
        </span>
        <span><span aria-hidden="true">– </span>{years.length} UIL {years.length === 1 ? "Title" : "Titles"}{final ? " entering this final" : ""}</span>
      </p>
      <p className="text-[0.6875rem] leading-snug text-white/70">{yearList}</p>
    </div>
  );
}
