import { createHash } from "node:crypto";
import type { Game } from "@/types/platform";

export type Fixture = { id: string; season: number; kickoff: string; date: string; home: string; away: string };
export type FinalSource = { id: string; endpoint: string };
export type Job = { ticket: string; fixture: Fixture; sources: FinalSource[] };
type EventRow = Record<string, unknown>;
type Feed = { health: string; retrySeconds?:number; digest?: string; events: EventRow[] };

const chicago = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" });

export function verificationFixtures(games: Game[], now: number): Fixture[] {
  return games.flatMap(game => {
    if (!["regular", "district", "playoff"].includes(game.gameType ?? "") ||
      !["upcoming", "scheduled", "live"].includes(game.status) || !game.kickoff?.includes("T") ||
      !game.homeSchoolSlug || !game.awaySchoolSlug || game.homeSchoolSlug === game.awaySchoolSlug ||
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

function normalizeFeed(raw: string): Feed {
  const payload: unknown = JSON.parse(raw);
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
    events.push({ sport:e.sport,level:e.level,state:e.state,season:e.season,date:e.date,status:e.status,
      result:e.result,origin:e.origin,reporting:e.reporting,attributions:e.attributions,teams });
  }
  return { health:"ok", digest:createHash("sha256").update(raw).digest("hex"), events };
}

async function readFeed(endpoint: string, permitted: ReadonlySet<string>, get: typeof fetch): Promise<Feed> {
  const failed = (health: string): Feed => ({health,events:[]});
  try {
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
    return normalizeFeed(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks)));
  } catch { return failed("unreadable"); }
}

export async function collectFinalChecks(jobs: Job[], permitted: ReadonlySet<string>, get = fetch) {
  const feeds = new Map<string,Promise<Feed>>();
  return Promise.all(jobs.map(async job => {
    const samples = await Promise.all(job.sources.map(async source => {
      let pending = feeds.get(source.endpoint);
      if (!pending) {
        pending = readFeed(source.endpoint,permitted,get);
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
