import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FeaturedAthleteCard } from "@/components/FeaturedAthlete";
import { getSpotlight } from "@/data/featured-athletes";
import { getSchoolBySlug } from "@/lib/schools";

type Props = { params: Promise<{ id: string }> };

async function loadSpotlight(params: Props["params"]) {
  const athlete = getSpotlight((await params).id);
  if (!athlete) notFound();
  const school = getSchoolBySlug(athlete.school);
  if (!school) notFound();
  return { athlete, school };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { athlete, school } = await loadSpotlight(params);
  const { name, number, classYear, shareUrl, positions, totalTDs, scrimmageYards, through } = athlete;
  const title = `${name} #${number} · ${school.fullName} | VarsityVue Featured Athlete`;
  const description = `Class of ${classYear} · ${positions} · ${totalTDs} total touchdowns and ${scrimmageYards.toLocaleString("en-US")} yards from scrimmage in ${through}.`;
  const image = {
    url: `${shareUrl}/card.png`, width: 1200, height: 630, type: "image/png",
    alt: `${name} #${number}, ${school.fullName}, Class of ${classYear}. ${athlete.photos[0].alt}`,
  };
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: shareUrl },
    openGraph: { title, description, siteName: "VarsityVue", type: "article", url: shareUrl, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function SpotlightPage({ params }: Props) {
  const { school, athlete } = await loadSpotlight(params);
  const hub = `/schools/${school.slug}`;
  return (
    <main className="min-h-screen bg-[#050505] pb-12 text-white">
      <nav aria-label="Team links" className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-3 text-xs font-bold text-white/80 sm:px-6 sm:text-sm lg:px-8">
        <Link href={hub} className="py-3 hover:underline">← {school.fullName} hub</Link>
        <Link href={`${hub}/roster`} className="py-3 hover:underline">{athlete.season} roster →</Link>
      </nav>
      <FeaturedAthleteCard school={school} athlete={athlete} standalone />
    </main>
  );
}
