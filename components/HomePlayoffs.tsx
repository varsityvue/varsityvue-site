import Link from "next/link";
import Image from "next/image";
import type { HomeFootballSeason } from "@/lib/home-football-season";
import { formatPlayoffKickoff } from "@/lib/playoffs";
import { verifiedWinner } from "@/lib/playoff-bracket-advancement";
import { getSchoolLogoPath, getSchoolLogoImageStyle } from "@/data/school-logos";

export function HomePlayoffs({ state, scoresAvailable, heading }: { state: HomeFootballSeason; scoresAvailable: boolean; heading?: string }) {
  const cards = state.games.map(({ game, presentation }) => {
    const teams = [
      { name: game.awayTeam, slug: game.awaySchoolSlug, score: game.awayScore ?? game.score?.away },
      { name: game.homeTeam, slug: game.homeSchoolSlug, score: game.homeScore ?? game.score?.home },
    ];
    const broadcast = game.mediaLinks?.filter(link => ["radio", "stream", "tv"].includes(link.type));
    return <li key={game.id}><Link href={`/games/${game.id}`} className="block h-full rounded-xl border border-white/15 bg-white/[0.035] p-3 hover:bg-white/10">
      <div className="flex flex-wrap justify-between gap-x-2 text-xs text-white/70"><span>{game.playoff?.division}</span><span>{presentation.kind === "scheduled" ? formatPlayoffKickoff(game.kickoff) : presentation.label}</span></div>
      {teams.map(team => {
        const logo = team.slug && getSchoolLogoPath(team.slug);
        return <div key={team.slug ?? team.name} className="mt-1.5 flex min-w-0 items-center gap-2 text-sm font-bold">
          {logo && team.slug && <Image src={logo} width={24} height={24} alt="" style={getSchoolLogoImageStyle(team.slug)} className="size-6 shrink-0 object-contain" />}
          <span>{team.name ?? "Opponent TBD"}</span>{presentation.showScore && <span className="ml-auto tabular-nums">{team.score}</span>}
        </div>;
      })}
      <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-white/70"><span>{state.phase === "complete" ? "Champion · " + verifiedWinner(game) : broadcast?.map(link => link.label).join(" · ")}</span><span className="font-bold text-white">Game Center →</span></div>
    </Link></li>;
  });
  return <section aria-labelledby="home-playoff-round" className="rounded-2xl border border-white/15 border-t-[3px] border-t-[var(--vv-primary)] bg-[#090909] p-3.5 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <h2 id="home-playoff-round" className="text-2xl font-black tracking-tight sm:text-3xl">{heading ?? `${state.season} ${state.title}`}</h2>
      <Link href="/playoffs" className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4">Playoff Central →</Link>
    </div>
    {state.description && <p className="mb-2 text-sm text-white/75">{state.description}</p>}
    {!scoresAvailable && <p role="status" className="mb-2 text-sm text-white/75">Score updates are temporarily unavailable.</p>}
    {state.phase === "gap" && cards.length > 0 && <h3 className="mb-2 text-sm font-bold">Recent playoff results</h3>}
    {cards.length > 0 && <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{cards.slice(0, 3)}</ul>}
    {cards.length > 3 && <details className="mt-1"><summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Show all {cards.length} games</summary><ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{cards.slice(3)}</ul></details>}
    {state.phase === "complete" && <Link href="/legacy" className="inline-flex min-h-11 items-center text-sm font-bold underline">Legacy &amp; Archives →</Link>}
  </section>;
}
