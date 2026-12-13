import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function ChampionshipWeekHeadline() {
  return (
    <header className="border-y border-white/15 bg-[linear-gradient(112deg,#8b1020_0%,#650c1b_55%,#300911_100%)] px-4 py-5 text-white sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto max-w-[1440px]">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e2bdba]">Texas football · 1A–6A</p>
        <h1 className="mt-2 text-[clamp(2rem,7vw,4.75rem)] font-black uppercase leading-[0.98] tracking-tight">
          State Championships
        </h1>
        <p className="mt-2 text-sm font-medium text-[#ecd7d2] sm:text-base">Dec. 16–19 · AT&amp;T Stadium, Arlington</p>
        <Link href="/games?season=2026&week=17" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#b78082] bg-[#351117] px-4 text-sm font-bold text-[#f4ebdd] hover:border-[#f4ebdd] hover:bg-[#481620] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
          View championship games <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </div>
    </header>
  );
}
