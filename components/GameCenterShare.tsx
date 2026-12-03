"use client";
import { useState } from "react";
import { Share2 } from "lucide-react";
import { track } from "@vercel/analytics";

export default function GameCenterShare({ gameId }: { gameId: string }) {
  const [message, setMessage] = useState("");
  const [fallback, setFallback] = useState("");
  async function share() {
    const url = new URL("/games/" + encodeURIComponent(gameId), window.location.origin).href;
    setMessage("");
    setFallback("");
    if (navigator.share) {
      try {
        await navigator.share({ title: "VarsityVue Game Center", url });
        track("Game Center share", { game: gameId, method: "native" });
        setMessage("Shared");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      track("Game Center share", { game: gameId, method: "copy" });
      setMessage("Link copied");
    } catch {
      setFallback(url);
      setMessage("Copy the game link below.");
    }
  }
  return <div className="w-full">
    <button type="button" onClick={() => void share()} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold text-white hover:bg-white/10"><Share2 aria-hidden="true" size={18} />Share Game Center</button>
    <span role="status" className="text-xs text-white/70">{message}</span>
    {fallback && <input aria-label="Game Center link" readOnly value={fallback} onFocus={event => event.currentTarget.select()} className="w-full rounded-lg border border-white/20 bg-black p-2 text-xs text-white" />}
  </div>;
}
