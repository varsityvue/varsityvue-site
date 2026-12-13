import Link from "next/link";
import type { Game } from "@/types/platform";
import type { GamePresentationKind } from "@/lib/game-presentation";

export function hasStephenvilleSemifinalRecap(game: Game, kind: GamePresentationKind) {
  return kind === "verified_final"
    && game.id === "2026-state-semifinal-4a-d1-2"
    && game.awaySchoolSlug === "stephenville" && game.awayScore === 52
    && game.homeSchoolSlug === "comal-davenport" && game.homeScore === 31;
}

export default function StephenvilleSemifinalRecap() {
  return (
    <article className="max-w-3xl">
      <p className="text-xs font-bold uppercase tracking-widest text-white/60">Semifinal recap</p>
      <h2 className="mt-2 text-2xl font-black leading-tight sm:text-3xl">
        Stephenville rallies past Davenport for its 31st straight win
      </h2>
      <div className="mt-4 space-y-3 text-sm leading-6 text-white/80 sm:text-base sm:leading-7">
        <p>Stephenville trailed 14–0 before Ethan Sanchez kicked a 38-yard field goal on the last play of the first half to put the Yellow Jackets ahead 17–14. They went on to beat Davenport 52–31 at The Pfield.</p>
        <p>Quarterback Trot Jordan ran for 257 yards and six touchdowns on 12 carries and threw for a seventh touchdown. After the Stephenville defense made a goal-line stand, Jordan went 95 yards for the final score with 3:25 left.</p>
        <p><strong>Up next</strong> · Stephenville faces undefeated Lindale for the <Link className="font-bold underline underline-offset-4" href="/games/2026-state-championship-4a-d1">Class 4A Division I state title</Link> at 3 p.m. Saturday, Dec. 19, at AT&amp;T Stadium in Arlington. A win would match the 1993 and 1994 Yellow Jackets, who went a combined 32–0 and won back-to-back titles.</p>
      </div>
    </article>
  );
}
