import Link from "next/link";
import { ArrowRight, Trophy } from "lucide-react";

export function ChampionshipWeekHeadline() {
  return (
    <header className="relative isolate overflow-hidden border-y border-white/15 bg-[linear-gradient(112deg,#8b1020_0%,#650c1b_55%,#300911_100%)] px-4 py-5 text-white sm:px-6 sm:py-7 lg:px-8">
      <div className="relative mx-auto max-w-[1440px]">
        <Trophy aria-hidden="true" strokeWidth={0.9} className="pointer-events-none absolute -right-7 top-1/2 -z-10 size-40 -translate-y-1/2 -rotate-12 text-white/[0.09] sm:right-6 sm:size-60" />
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/85">Texas football · 2A–4A</p>
        <h1 className="mt-2 text-[clamp(2rem,7vw,4.75rem)] font-black uppercase leading-[0.98] tracking-tight">
          State Championships
        </h1>
        <p className="mt-2 text-sm font-semibold text-white/90 sm:text-base">Dec. 16–19 · AT&amp;T Stadium, Arlington</p>
        <Link href="/games?season=2026&week=17" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-[#590d18] hover:bg-[#f4ebdd] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
          View championship games <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </div>
    </header>
  );
}
