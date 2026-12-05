import Image from "next/image";
import { Tv, Radio, ChevronRight, MapPin, CalendarDays, Ellipsis } from "lucide-react";
import { getSchoolLogoPath, getSchoolLogoImageStyle } from "@/data/school-logos";
import { gameOpponentPrefix } from "@/lib/game-site-presentation";
import Link from "next/link";
import ShareAction from "./ShareAction";
import { gameShare } from "@/lib/game-share";
import type { WeeklyGame } from "@/lib/unified-games";
import { getGamePresentation } from "@/lib/game-presentation";
import { liveGameContext } from "@/lib/live-period";
import { scoreAttributionText } from "@/lib/public-score-state";
import { distanceLabel } from "@/lib/geo-distance";
function TeamIdentity({ slug, name }: { slug?: string | null; name: string }) {
  const path = slug ? getSchoolLogoPath(slug) : undefined;
  return <div className="flex min-w-0 items-center gap-2">
    {path && slug ? <div aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden"><Image src={path} alt="" width={40} height={40} sizes="40px" loading="lazy" style={getSchoolLogoImageStyle(slug)} className="h-7 w-7 object-contain" /></div> : <div aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-xs font-bold text-white/65">{name.trim().split(/\s+/).slice(0,3).map(part => part[0]).join("").toUpperCase()}</div>}
    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}</span>
  </div>;
}

export default function WeeklyGameRow({
  game: g,
  now,
  returnUrl,
  pending,
  followed,
  distance,
  moved,
  onNearbySelection,
}: {
  game: WeeklyGame;
  now: Date;
  returnUrl: string;
  pending: boolean;
  followed: boolean;
  distance?: number;
  moved?: boolean;
  onNearbySelection?: () => void;
}) {
  const p = getGamePresentation(g, now),
    byline = scoreAttributionText(g);
  const hasScore = p.showScore || p.authoritativeLive;
  const date = g.kickoff
    ? new Date(g.kickoff.includes("T") ? g.kickoff : g.kickoff + "T12:00:00Z")
    : null;
  const kickoff =
    date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          timeZone: g.kickoff?.includes("T") ? "America/Chicago" : "UTC",
          ...(g.kickoff?.includes("T")
            ? { hour: "numeric" as const, minute: "2-digit" as const }
            : {}),
        }).format(date)
      : "Date TBD";
  const detail = `/games/${encodeURIComponent(g.id)}?return=${encodeURIComponent(returnUrl)}`;
  const broadcasts = (g.mediaLinks ?? []).filter((l) =>
    ["radio", "stream", "tv"].includes(l.type),
  );
  const report =
    !["scrimmage", "bye"].includes(g.gameType) &&
    ["live", "scheduled"].includes(g.status);
  return (
    <article data-game-id={g.id} className="weekly-row">
      <Link prefetch={false} href={detail} onClick={onNearbySelection} onAuxClick={e => {if (e.button === 1) onNearbySelection?.();}} className="weekly-row-link !py-2">
        <p className="weekly-status !mb-1 !gap-1">
          <span
            className={p.authoritativeLive ? "live-dot" : ""}
            aria-hidden="true"
          />
          {moved
            ? "Final · moved to Completed"
            : p.freshness === "fresh"
              ? `${p.label}${g.score?.period || g.score?.clock ? ` · ${liveGameContext(g.score?.period, g.score?.clock)}` : ""}`
              : p.label}
          {g.classification ? ` · ${g.classification.replace(/Division\s+II\b/i, "DII").replace(/Division\s+I\b/i, "DI")}` : ""}
          {g.gameType === "scrimmage" ? " · Scrimmage" : ""}
          {g.districtGame ? " · District" : ""}
        </p>
        {g.gameType === "playoff" && g.playoff?.round && <p className="weekly-meta mb-1 text-xs">{g.playoff.round}{g.playoff.region ? ` · ${/^Region\b/i.test(g.playoff.region) ? g.playoff.region : `Region ${g.playoff.region}`}` : ""}</p>}
        <div className="weekly-teams items-center !gap-y-1 !mb-1">
          <TeamIdentity slug={g.awaySchoolSlug} name={g.awayTeam ?? "Away Team"} />
          <strong>
            {hasScore ? (g.awayScore ?? g.score?.away ?? "—") : ""}
          </strong>
          <TeamIdentity slug={g.homeSchoolSlug} name={g.homeTeam ?? "Home Team"} />
          <strong>
            {hasScore ? (g.homeScore ?? g.score?.home ?? "—") : ""}
          </strong>
        </div>
        {p.freshness && g.scoreVerifiedAt && Number.isFinite(Date.parse(g.scoreVerifiedAt)) && (
          <p className="weekly-meta text-xs">Last verified <time dateTime={g.scoreVerifiedAt}>{new Intl.DateTimeFormat("en-US", {
            timeZone: "America/Chicago", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
          }).format(new Date(g.scoreVerifiedAt))}</time></p>
        )}
        {g.resultType === "forfeit" && (
          <p className="weekly-meta">
            Forfeit{g.winnerName ? ` · Winner: ${g.winnerName}` : ""}
          </p>
        )}
        {g.resultType === "no_contest" && (
          <p className="weekly-meta">No contest</p>
        )}
        <p className="weekly-meta">
          <CalendarDays size={13} aria-hidden="true" className="mr-1 inline-block align-text-bottom" />{kickoff}
          {!g.kickoff?.includes("T") ? " · Time TBD" : ""}
          {followed && distance !== undefined ? " · Following" : ""}
          {distance !== undefined ? ` · ${distanceLabel(distance)}` : ""}
        </p>
        <p className="weekly-meta">
          <MapPin size={13} aria-hidden="true" className="mr-1 inline-block align-text-bottom" />{g.locationInfo.locationQuality === "verified"
            ? `${g.locationInfo.venueName} · ${g.locationInfo.city}`
            : (g.venue ?? "Venue TBD")}
        </p>
        {byline && <p className="weekly-byline !mt-1">{byline}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-1 text-xs text-white/70">
          {!["verified_final","verified_exceptional","cancelled","postponed"].includes(p.kind) && broadcasts.some(l => l.type === "stream" || l.type === "tv") && <span className="inline-flex items-center gap-1"><Tv size={15} aria-hidden="true" />Video</span>}
          {!["verified_final","verified_exceptional","cancelled","postponed"].includes(p.kind) && broadcasts.some(l => l.type === "radio") && <span className="inline-flex items-center gap-1"><Radio size={15} aria-hidden="true" />Radio</span>}
          <span className="ml-auto inline-flex items-center gap-1 font-bold text-white">Game Center<ChevronRight size={14} aria-hidden="true" /></span>
        </div>
      </Link>
      <div className="weekly-row-controls">
      <ShareAction {...gameShare(g, now)} className="weekly-share" />
      <details className="weekly-actions">
        <summary aria-label={`Actions for ${g.awayTeam} ${gameOpponentPrefix(g)} ${g.homeTeam}`}>
          <Ellipsis size={20} aria-hidden="true" />
        </summary>
        <div className="weekly-action-menu">
          <Link prefetch={false} href={detail} onClick={onNearbySelection} onAuxClick={e => {if (e.button === 1) onNearbySelection?.();}}>
            Game Center →
          </Link>
          {g.previewHref && (
            <Link prefetch={false} href={detail} onClick={onNearbySelection} onAuxClick={e => {if (e.button === 1) onNearbySelection?.();}}>
              Featured preview →
            </Link>
          )}
          {g.recordLabel && <p>{g.recordLabel}</p>}
          {g.statsLabel && <p>{g.statsLabel}</p>}
          {broadcasts.map((l) => (
            <a
              key={`${l.type}-${l.url}`}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {l.type === "radio" ? "Listen" : "Watch"} · {l.label}{l.type !== "radio" && /nfhsnetwork\.com/i.test(l.url) && !/subscription/i.test(l.label) ? " (Subscription)" : ""} →
            </a>
          ))}
          {(g.venueAddress ||
            g.locationInfo.locationQuality === "verified") && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(g.venueAddress ?? (g.locationInfo.locationQuality === "verified" ? `${g.locationInfo.venueName}, ${g.locationInfo.city}, TX` : ""))}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Venue map →
            </a>
          )}
          {report && (
            <Link
              prefetch={false}
              href={`/report-score?game=${encodeURIComponent(g.id)}`}
            >
              {pending
                ? "Pending Review"
                : g.status === "live"
                  ? "Report Live Score"
                  : "Report Final Score"}{" "}
              →
            </Link>
          )}
        </div>
      </details>
      </div>
    </article>
  );
}
