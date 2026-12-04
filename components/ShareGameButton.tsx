"use client";

import { useState } from "react";

export default function ShareGameButton({ gameId }: { gameId: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const url = "https://varsityvue.com/games/" + encodeURIComponent(gameId);

  async function shareGame() {
    setStatus("idle");
    if (navigator.share) {
      try {
        await navigator.share({ title: document.title, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }

  return (
    <>
      <button type="button" onClick={shareGame} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2.5 text-[10px] font-black uppercase tracking-[0.1em] text-white transition hover:bg-white/15 sm:gap-2 sm:rounded-xl sm:px-4 sm:py-3 sm:text-xs sm:tracking-[0.14em]">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15V3m-4 4 4-4 4 4M6 11H4v10h16V11h-2" />
        </svg>
        Share game
      </button>
      <span role="status" className={status === "copied" ? "self-center text-xs text-white" : "sr-only"}>
        {status === "copied" && "Game link copied"}
      </span>
      {status === "manual" && (
        <label className="w-full text-sm text-white">
          Copy this game link
          <input readOnly value={url} onFocus={event => event.target.select()} className="mt-1 block w-full rounded border border-white/30 bg-black p-2" />
        </label>
      )}
    </>
  );
}
