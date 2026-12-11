import Link from "next/link";

type Check = {
  id: string; game_id: string; mode: "shadow" | "publish"; started_at: string; finished_at: string | null;
  fixture: { away: string; home: string; date: string }; superseded: boolean | null;
  decision: {status:string; scores:number[][]; direct_sources:number} | null;
  sources: { id:string; endpoint:string; lineage:string[] }[];
  samples: Record<string,{health:string;digest?:string;observedAt?:string;events:{permalink?:string|null;status:string;origin:string;teams:{id:string;score:number|null}[]}[]}> | null;
};
export type Desk = {as_of:string;mode:string;sources:number;checks:Check[]};
const formatTime = (time:string) => new Date(time).toLocaleString("en-US",{timeZone:"America/Chicago",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const labels:Record<string,string> = {
  eligible:"Eligible in shadow",published:"Published",conflict:"Conflicting finals",exception:"Exceptional result",identity_conflict:"Conflicting matchup",
  source_unavailable:"Source unavailable",status_unconfirmed:"Final status unconfirmed",invalid_score:"Invalid score",
  dependent_sources:"Shared reporting origin",single_or_unproven:"Single or unproven source",insufficient:"Insufficient evidence",
  protected:"Existing terminal result",owner_review:"Owner review",stale_context:"Context changed",
};
export default function FinalDesk({desk,game,view="recent"}:{desk:Desk;game?:string;view?:string}) {
  return <section className="mx-auto max-w-4xl space-y-6 p-5 text-white sm:p-8">
    <Link href="/internal/score-intelligence" className="text-sm underline">← Missing score folder</Link>
    <h1 className="text-3xl font-black">Final score verification</h1>
    <p className="text-sm text-white/70">Automation <strong>{desk.mode}</strong> · {desk.sources} enabled sources · Latest check {desk.checks[0] ? formatTime(desk.checks[0].started_at) : "none"}</p>
    <form className="flex flex-wrap items-end gap-3"><label className="text-sm">Game ID<input className="mt-1 block rounded border border-white/30 bg-black px-2 py-1" name="game" defaultValue={game} maxLength={200}/></label>
      <label className="text-sm">Show<select className="mt-1 block rounded border border-white/30 bg-black px-2 py-1" name="view" defaultValue={view}>
        <option value="recent">Recent checks</option><option value="exceptions">Current exceptions</option><option value="eligible">Shadow eligible</option><option value="published">Publication history</option>
      </select></label>
      <button className="rounded border border-white/30 px-3 py-1">Filter history</button></form>
    {!desk.checks.length && <p>No verification checks recorded for this selection.</p>}
    {desk.checks.map(check=>{
      const status = check.decision?.status;
      const label = status ? labels[status] ?? status : Date.parse(desk.as_of)-Date.parse(check.started_at)>240000 ? "Expired check" : "Checking sources";
      return <article key={check.id} className="space-y-2 rounded-xl border border-white/20 p-4">
        <p className="text-xs uppercase text-white/65">{check.mode} · {formatTime(check.started_at)}</p>
        <h2 className="text-lg font-bold">{check.fixture.away} at {check.fixture.home}</h2>
        <p><strong>{label}</strong>{check.superseded && " · Superseded by a later official decision"}</p>
        {check.decision?.scores.map(([a,h])=><p key={a+"-"+h}>{check.fixture.away} {a} · {check.fixture.home} {h}</p>)}
        <details><summary className="cursor-pointer text-sm underline">Evidence and reporting origins</summary>
          {check.sources.map(s=><div key={s.id} className="mt-3 border-t border-white/15 pt-2 text-sm">
            <a href={s.endpoint} target="_blank" rel="noreferrer" className="underline">{s.id}</a> · {check.samples?.[s.id]?.health ?? "pending"}
            <p className="text-white/60">Reporting chain · {s.lineage.join(", ")}</p>
            {check.samples?.[s.id]?.events.map((e,i)=><p key={i}>{e.status} · {e.teams.map(t=>t.id+" "+(t.score??"—")).join(" / ")} · {e.origin}{e.permalink && <a className="ml-2 underline" href={e.permalink} target="_blank" rel="noreferrer">Original report</a>}</p>)}
          </div>)}
        </details>
        <div className="flex flex-wrap gap-4 text-sm underline">
          <Link href={`/games/${encodeURIComponent(check.game_id)}`}>Game Center</Link>
          <Link href={`/internal/score-review/history?q=${encodeURIComponent(check.game_id)}`}>Score history</Link>
          <Link href={`/internal/score-review/correct?game=${encodeURIComponent(check.game_id)}`}>Review correction</Link>
        </div>
      </article>;
    })}
  </section>;
}
