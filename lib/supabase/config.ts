const fallbackUrl = "https://assignment004-preview.invalid";
const fallbackPublishableKey = "sb_publishable_assignment004_preview_fixture";

export function getSupabaseConfig() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || fallbackUrl,
    publishableKey:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || fallbackPublishableKey,
  };
}
