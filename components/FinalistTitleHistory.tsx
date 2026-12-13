import { Trophy } from "lucide-react";

// UIL football championships across all classifications, entering the 2026 finals.
// https://www.uiltexas.org/football/all-time-appearances
// https://www.uiltexas.org/historical-archives/athletics/archives/football/champions.html
const titleSeasons: Partial<Record<string, readonly number[]>> = {
  "mansfield-timberview": [],
  "fort-bend-crawford": [],
  "north-crowley": [2003, 2024],
  "sheldon-king": [],
  "frisco-lone-star": [],
  "smithson-valley": [2024, 2025],
  "allen": [2008, 2012, 2013, 2014, 2017],
  "katy": [1959, 1997, 2000, 2003, 2007, 2008, 2012, 2015, 2020],
  "matador-motley-county": [2007],
  "strawn": [2003, 2008, 2017, 2018, 2021],
  "jayton": [1984, 1985, 2024, 2025],
  "gordon": [1996, 1999, 2023, 2024, 2025],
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

const previousFinalistSeason: Partial<Record<string, number>> = {
  "frisco-lone-star": 2025,
  "sheldon-king": 2025,
  lindale: 2020,
  robinson: 2006,
};

function shortSeason(year: number) {
  return `’${String(year).slice(-2)}`;
}

export default function FinalistTitleHistory({ slug, final }: { slug?: string; final: boolean }) {
  if (!slug) return null;
  const years = titleSeasons[slug];
  if (!years) return null;
  if (!years.length) {
    const previousSeason = previousFinalistSeason[slug];
    return (
      <div className="mt-1.5 text-xs">
        <p className="font-semibold text-white/85">{final ? "Entered final with 0 UIL titles" : "Chasing UIL Title No. 1"}</p>
        {previousSeason && <p className="text-[0.6875rem] leading-snug text-white/70">State finalist in {shortSeason(previousSeason)}</p>}
      </div>
    );
  }
  const seasons = years.map(shortSeason);
  const yearList = seasons.length === 1 ? seasons[0] : `${seasons.slice(0, -1).join(", ")} & ${seasons.at(-1)}`;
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
