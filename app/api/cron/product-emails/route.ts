import { runFinalVerification } from "@/lib/final-verification-worker";
import { drainPickemEmailReminders, drainProductEmails, enqueuePickemEmailReminders } from "@/lib/product-email-worker";
import { syncMissingScoreIntelligence } from "@/lib/missing-score-intelligence";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [pickemEnqueue, scoreIntelligence] = await Promise.all([
    enqueuePickemEmailReminders(),
    syncMissingScoreIntelligence(),
  ]);
  const [outcomes, pickemOutcomes, finalVerification] = await Promise.all([
    drainProductEmails(5),
    drainPickemEmailReminders(3),
    runFinalVerification().catch(() => ({ status: "worker_failed" })),
  ]);
  return Response.json({ outcomes, pickemEnqueue, pickemOutcomes, scoreIntelligence, finalVerification });
}
