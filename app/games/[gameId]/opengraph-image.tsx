import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getSchoolLogoPath } from "@/data/school-logos";
import { getDynamicGames } from "@/lib/dynamic-games";
import { getSchoolBySlug } from "@/lib/schools";
import { getStandingForSchoolFromGames } from "@/lib/standings";
import { completePostseasonStanding } from "@/lib/playoff-record-presentation";
import type { Game } from "@/types/platform";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function kickoffLabel(game: Game) {
  const value = game.kickoff || game.date;
  if (!value) return "KICKOFF TBD";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? value + "T12:00:00Z" : value);
  if (!Number.isFinite(date.getTime())) return "KICKOFF TBD";
  const timeZone = "America/Chicago";
  const day = date.toLocaleDateString("en-US", { timeZone, weekday: "short", month: "short", day: "numeric" });
  const time = dateOnly ? "TIME TBD" : date.toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit", timeZoneName: "short" }).replace(":00", "");
  return (day + " · " + time).toUpperCase();
}

async function teamPanel(slug: string | undefined, name: string, game: Game, prior: Game[]) {
  const school = slug && getSchoolBySlug(slug);
  const logo = slug && getSchoolLogoPath(slug);
  const image = logo ? await sharp(path.join(process.cwd(), "public", logo))
    .resize(270, 196, { fit: "inside" }).png().toBuffer() : undefined;
  const standing = school && game.playoff && ["Regional Semifinal", "Regional Final", "State Semifinal", "State Championship"].includes(game.playoff.round)
    ? completePostseasonStanding(getStandingForSchoolFromGames(school.slug, prior), prior, school.slug, game.season) : undefined;
  return {
    name, logo: image && "data:image/png;base64," + image.toString("base64"),
    color: school ? school.colors.primary : "#33343a",
    caption: [school && school.mascot, standing?.hasVerifiedSeasonBaseline && `${standing.overallWins}-${standing.overallLosses}`].filter(Boolean).join("  |  ").toUpperCase(),
    initials: school ? school.abbreviation : name.split(/\s+/).map(word => word[0]).slice(0, 3).join(""),
  };
}

function Panel({ team }: { team: Awaited<ReturnType<typeof teamPanel>> }) {
  return <div style={{ display: "flex", width: 600, height: 452, padding: "20px 48px", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
    <div style={{ height: 195, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {team.logo ? <img src={team.logo} height={170} width={245} style={{ objectFit: "contain" }} /> : <div style={{ fontSize: 78 }}>{team.initials}</div>}
    </div>
    <div style={{ display: "flex", marginTop: 16, alignItems: "center", justifyContent: "center", fontSize: Math.min(76, Math.max(27, Math.floor(732 / team.name.length))), lineHeight: 1.03 }}>{team.name.toUpperCase()}</div>
    <div style={{ display: "flex", fontSize: 19, letterSpacing: 2, marginTop: 10 }}>{team.caption}</div>
  </div>;
}

export default async function GameOpenGraphImage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  if (gameId === "2026-regional-semifinal-2a-d1-ii-2") {
    const card = await readFile(path.join(process.cwd(), "public/images/de-leon-mason-regional-2026.png"));
    return new Response(new Uint8Array(card), { headers: { "Content-Type": contentType } });
  }
  if (gameId === "2026-regional-semifinal-2a-d2-ii-2") {
    const card = await readFile(path.join(process.cwd(), "public/images/goldthwaite-santo-regional-2026.png"));
    return new Response(new Uint8Array(card), { headers: { "Content-Type": contentType } });
  }
  if (gameId === "2026-regional-semifinal-2a-d1-ii-1") {
    const card = await readFile(path.join(process.cwd(), "public/images/cisco-muenster-regional-2026.png"));
    return new Response(new Uint8Array(card), { headers: { "Content-Type": contentType } });
  }
  if (gameId === "2026-regional-semifinal-4a-d1-iii-2") {
    const card = await readFile(path.join(process.cwd(), "public/images/stephenville-bay-city-regional-2026.png"));
    return new Response(new Uint8Array(card), { headers: { "Content-Type": contentType } });
  }
  const games = await getDynamicGames();
  const game = games.find(row => row.id === gameId);
  if (!game) return new Response(null, { status: 404 });
  const prior = games.filter(row => row.season === game.season && row.id !== game.id &&
    Date.parse(row.kickoff ?? row.date ?? "") < Date.parse(game.kickoff ?? game.date ?? ""));
  const [away, home, font] = await Promise.all([
    teamPanel(game.awaySchoolSlug, game.awayTeam ?? "Away", game, prior),
    teamPanel(game.homeSchoolSlug, game.homeTeam ?? "Home", game, prior),
    readFile(path.join(process.cwd(), "assets/share/scorecard-bold.woff")),
  ]);
  const division = game.playoff?.division.replace(/-D1$/, " DI").replace(/-D2$/, " DII").replace("Division II", "DII").replace("Division I", "DI");
  const stage = game.playoff ? division + "  /  " + game.playoff.round : game.week ? "Week " + game.week : "Game preview";
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", flexDirection: "column", background: "#101015", color: "#fff", fontFamily: "Scorecard" }}>
      <div style={{ height: 84, padding: "0 50px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", fontSize: 39, letterSpacing: -2, transform: "skewX(-9deg)" }}>VARSITY<span style={{ color: "#8B1020" }}>VUE</span></div>
        <div style={{ fontSize: 19, letterSpacing: 3 }}>{stage.toUpperCase()}</div>
      </div>
      <div style={{ display: "flex", height: 452, position: "relative", backgroundColor: "#222" }}>
        <svg width="1200" height="452" style={{ position: "absolute", top: 0, left: 0 }} viewBox="0 0 1200 452">
          <path d="M0 0H670L535 452H0Z" fill={away.color} /><path d="M670 0H1200V452H535Z" fill={home.color} />
          <path d="M0 0H1200V452H0Z" fill="#111117" opacity=".52" />
        </svg>
        <Panel team={away} /><Panel team={home} />
        <div style={{ display: "flex", position: "absolute", left: 564, top: 196, padding: "2px 12px", backgroundColor: "#eee9df", color: "#141318", fontSize: 32, transform: "skewX(-8deg)" }}>VS</div>
      </div>
      <div style={{ display: "flex", flex: 1, padding: "0 48px", alignItems: "center", justifyContent: "space-between", fontSize: 21 }}>
        <div>{kickoffLabel(game)}</div><div style={{ display: "flex", maxWidth: 660, fontSize: 20, textAlign: "right" }}>{game.venue || "Venue TBD"}</div>
      </div>
    </div>, { ...size, fonts: [{ name: "Scorecard", data: font, weight: 700 }], });
}
