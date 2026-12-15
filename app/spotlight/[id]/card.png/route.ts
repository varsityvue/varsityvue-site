import { athleteSpotlights, getSpotlight } from "@/data/featured-athletes";
import { renderSpotlightCard } from "@/lib/spotlight-card";
import { getSchoolBySlug } from "@/lib/schools";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return athleteSpotlights.map(({ id }) => ({ id }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const athlete = getSpotlight((await params).id);
  const school = athlete && getSchoolBySlug(athlete.school);
  if (!athlete || !school) return new Response(null, { status: 404 });
  return renderSpotlightCard(athlete, school);
}
