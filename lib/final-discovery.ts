import { createHash } from "node:crypto";
import type { Game } from "@/types/platform";

export type Fixture = { id: string; season: number; kickoff: string; date: string; home: string; away: string };
export type SportsPressMap = {
  season: number; seasonId:number; leagueId:number; schools: Record<string,string>; authors: number[]; scoreField:string;
};
export type FinalSource = { id: string; endpoint: string; sportspress?: SportsPressMap | null };
export type Job = { ticket: string; fixture: Fixture; sources: FinalSource[] };
type EventRow = Record<string, unknown>;
type Feed = { health: string; observedAt?:string; retrySeconds?:number; digest?: string; events: EventRow[] };

const chicago = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" });

export function verificationFixtures(games: Game[], now: number): Fixture[] {
  return games.flatMap(game => {
    if (!["regular", "district", "playoff"].includes(game.gameType ?? "") ||
      !["upcoming", "scheduled", "live"].includes(game.status) || !game.kickoff?.includes("T") ||
      game.sourceStatus === "mock" || !game.homeSchoolSlug || !game.awaySchoolSlug || game.homeSchoolSlug === game.awaySchoolSlug ||
      game.resultType === "forfeit" || game.resultType === "no_contest") return [];
    const start = Date.parse(game.kickoff);
    if (!Number.isFinite(start) || now - start < 90 * 60_000 || now - start > 12 * 3_600_000) return [];
    return [{ id: game.id, season: game.season, kickoff: game.kickoff, date: chicago.format(start),
      home: game.homeSchoolSlug, away: game.awaySchoolSlug }];
  });
}

function object(value: unknown): value is EventRow {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// SportsPress event results are keyed by this publisher's numeric team IDs. A published
// WordPress post or a computed winner alone does not establish an explicitly final game.
function sportsPressEvents(payload: unknown, source: FinalSource): EventRow[] {
  const map = source.sportspress!;
  if (!Array.isArray(payload) || payload.length > 128 || !object(map.schools) ||
      !Array.isArray(map.authors) || !map.authors.length || !Number.isInteger(map.season) ||
      ![map.seasonId,map.leagueId,...map.authors].every(id=>Number.isSafeInteger(id) && id>0) ||
      !/^[a-z][a-z0-9_]{0,40}$/.test(map.scoreField)) throw new Error("invalid_source_map");
  return payload.flatMap(e => {
    if (!object(e) || !Array.isArray(e.leagues) || !Array.isArray(e.seasons)) throw new Error("unidentified_competition");
    if (!e.leagues.includes(map.leagueId) || !e.seasons.includes(map.seasonId)) return [];
    if (!object(e) || e.type !== "sp_event" || !Array.isArray(e.teams) || e.teams.length !== 2 ||
      !e.teams.every(id=>/^[1-9]\d*$/.test(String(id))) || typeof e.date_gmt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(e.date_gmt)) throw new Error("invalid_event");
    const results = object(e.results) ? e.results : {};
    const teams = e.teams.map(key => {
      const row = results[String(key)];
      const value = object(row) ? row[map.scoreField] : null;
      return {id:map.schools[String(key)] ?? `unmapped-${key}`,
        score:/^(0|[1-9]\d{0,2})$/.test(String(value)) ? Number(value) : null};
    });
    const date=chicago.format(new Date(e.date_gmt+"Z"));
    const excerpt=object(e.excerpt) && typeof e.excerpt.rendered === "string" ? e.excerpt.rendered.trim() : "";
    const final = /^(?:final|<p>final<\/p>)$/i.test(excerpt);
    const outcomes=object(e.outcome) ? e.outcome : {};
    const winLoss = teams.every((team,i)=>team.score !== null && teams[1-i].score !== null &&
      outcomes[String((e.teams as unknown[])[i])] === (team.score > teams[1-i].score! ? "win" : "loss"));
    return [{sport:"football",level:"varsity",state:"TX",season:map.season,date,
      status:final ? "final":"unconfirmed",result:winLoss ? "played":"unconfirmed",
      reporting:map.authors.includes(Number(e.author)) ? "firsthand":"unproven",
      origin:source.id,attributions:[],teams,recordId:String(e.id),permalink:e.link,
      details:{author:e.author,providerTeams:e.teams,outcomes:e.outcome,league:map.leagueId,seasonId:map.seasonId,explicitFinal:final}}];
  });
}

function normalizeFeed(raw: string, source: FinalSource): Feed {
  const decoded: unknown = JSON.parse(raw);
  const payload: unknown = source.sportspress ? {schema:"football-finals/1",events:sportsPressEvents(decoded,source)} : decoded;
  if (!object(payload) || payload.schema !== "football-finals/1" || !Array.isArray(payload.events) || payload.events.length > 128)
    throw new Error("invalid_format");
  const events: EventRow[] = [];
  for (const e of payload.events) {
    if (!object(e) || !Array.isArray(e.teams) || e.teams.length !== 2 ||
      !e.teams.every(team => object(team) && typeof team.id === "string" && team.id.length <= 100) ||
      !["sport","level","state","date","status","result","origin","reporting"].every(key => typeof e[key] === "string" && (e[key] as string).length <= 100) ||
      !Number.isInteger(e.season) || !Array.isArray(e.attributions) || e.attributions.length > 16 ||
      !e.attributions.every(v => typeof v === "string" && v.length <= 100)) throw new Error("invalid_event");
    const teams = e.teams.map(t => ({id: t.id, score: typeof t.score === "number" ? t.score : null}));
    let permalink: string | null = null;
    if (typeof e.permalink === "string" && e.permalink.length <= 500) {
      try {
        const link = new URL(e.permalink);
        if (link.origin === new URL(source.endpoint).origin && !link.username && !link.password) permalink = link.href;
      } catch { /* The immutable report remains available without a permalink. */ }
    }
    events.push({ sport:e.sport,level:e.level,state:e.state,season:e.season,date:e.date,status:e.status,
      result:e.result,origin:e.origin,reporting:e.reporting,attributions:e.attributions,permalink,details:source.sportspress ? e.details : undefined,recordId:typeof e.recordId==="string" ? e.recordId.slice(0,100) : null,teams });
  }
  return { health:"ok", observedAt:new Date().toISOString(), digest:createHash("sha256").update(raw).digest("hex"), events };
}

async function readFeed(source: FinalSource, permitted: ReadonlySet<string>, get: typeof fetch): Promise<Feed> {
  const failed = (health: string): Feed => ({health,events:[]});
  try {
    const endpoint = source.endpoint;
    const url = new URL(endpoint);
    if (!permitted.has(endpoint) || url.protocol !== "https:" || url.port || url.username || url.password ||
        !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(url.hostname) || /(?:^|\.)(?:localhost|local|internal|invalid|test)$/.test(url.hostname) ||
        /(?:^|\.)varsityvue\.com$/.test(url.hostname)) return failed("unapproved_endpoint");
    const response = await get(url, {redirect:"error", cache:"no-store",credentials:"omit",
      headers:{Accept:"application/json"},signal:AbortSignal.timeout(6000)});
    if (!response.ok || !response.body || !/^application\/(?:[\w.+-]*\+)?json\b/i.test(response.headers.get("content-type") ?? "")) {
      await response.body?.cancel();
      if (response.status === 429 || (response.status === 503 && response.headers.has("retry-after"))) {
        const retry = response.headers.get("retry-after") || "";
        const seconds = /^\d+$/.test(retry) ? Number(retry) : (Date.parse(retry)-Date.now())/1000;
        return {...failed("rate_limited"), retrySeconds:Number.isFinite(seconds) ? Math.min(999999999,Math.max(300,Math.ceil(seconds))) : 3600};
      }
      return failed("unavailable");
    }
    if (source.sportspress && Number(response.headers.get("x-wp-totalpages")) > 1) {
      await response.body.cancel(); return failed("incomplete_feed");
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 131072) { await reader.cancel(); return failed("size_limit"); }
      chunks.push(value);
    }
    return normalizeFeed(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks)),source);
  } catch { return failed("unreadable"); }
}

export async function collectFinalChecks(jobs: Job[], permitted: ReadonlySet<string>, get = fetch) {
  const feeds = new Map<string,Promise<Feed>>();
  return Promise.all(jobs.map(async job => {
    const samples = await Promise.all(job.sources.map(async source => {
      let pending = feeds.get(source.endpoint);
      if (!pending) {
        pending = readFeed(source,permitted,get);
        feeds.set(source.endpoint,pending);
      }
      const feed = await pending;
      // Preserve ALL matching records, including duplicate or contradictory entries within one feed.
      const events = feed.events.filter(e => e.date === job.fixture.date && e.season === job.fixture.season &&
        (e.teams as {id:string}[]).some(t => t.id === job.fixture.away || t.id === job.fixture.home));
      return [source.id,{...feed,events}];
    }));
    return {ticket:job.ticket,samples:Object.fromEntries(samples)};
  }));
}
