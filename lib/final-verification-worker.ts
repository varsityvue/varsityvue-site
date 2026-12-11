import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getGames } from "@/lib/games";
import { collectFinalChecks, verificationFixtures, type Job } from "@/lib/final-discovery";
import { revalidatePath } from "next/cache";

export async function runFinalVerification() {
  const mode = process.env.FINAL_VERIFICATION_MODE;
  if (mode !== "shadow" && mode !== "publish") return {status:"off"};
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = mode === "shadow" ? process.env.FINAL_SHADOW_TOKEN : process.env.FINAL_PUBLISH_TOKEN;
  // Preview and staging require an explicitly pinned isolated project. Never follow the site's production fallback.
  if (!url || !key || !token || url !== process.env.FINAL_VERIFICATION_DATABASE) return {status:"configuration_blocked"};
  if (process.env.VERCEL_ENV !== "production") {
    const target = new URL(url);
    const ref = process.env.FINAL_ISOLATED_PROJECT_REF;
    const loopback = target.protocol === "http:" && ["127.0.0.1","localhost"].includes(target.hostname);
    const staging = ref && /^[a-z0-9]{20}$/.test(ref) && ref !== "outsnqcwrqfllusnljtv" && target.origin === `https://${ref}.supabase.co`;
    if (mode !== "shadow" || (!loopback && !staging)) return {status:"configuration_blocked"};
  }
  const schools = new Set((process.env.FINAL_COVERAGE_SCHOOLS ?? "de-leon,cisco").split(",").map(s => s.trim()).filter(Boolean));
  const fixtures = verificationFixtures(getGames(), Date.now()).filter(f => schools.has(f.away) || schools.has(f.home));
  if (fixtures.length > 128) return {status:"coverage_limit"};
  if (!fixtures.length) return {status:"idle"};
  const client = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error} = await client.rpc("claim_final_checks",{token,requested:mode,fixtures}).retry(false);
  if (error || !Array.isArray(data)) return {status:"claim_failed"};
  const jobs: Job[] = data;
  const allowed = new Set((process.env.FINAL_SOURCE_ENDPOINTS ?? "").split(/\s+/).filter(Boolean));
  const results = [];
  for (const sample of await collectFinalChecks(jobs,allowed)) {
    const {data:decision,error:failed} = await client.rpc("finish_final_check",{token,...sample}).retry(false);
    results.push(failed ? "finish_failed" : decision?.status);
    if (decision?.status === "published" && !failed) {
      const f = jobs.find(j => j.ticket === sample.ticket)!.fixture;
      revalidatePath("/districts/[slug]", "page");
      revalidatePath("/playoffs", "layout");
      for (const path of ["/","/games","/scoreboard","/internal/scoring","/internal/score-review","/pickem",`/games/${f.id}`,
        ...[f.home,f.away].flatMap(slug=>[`/schools/${slug}`,`/schools/${slug}/schedule`])]) revalidatePath(path);
    }
  }
  return {status:"checked",results};
}
