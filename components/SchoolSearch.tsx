import type { School } from "@/types/platform";
import { getFeaturedSchools } from "@/lib/schools";
import SchoolSearchClient from "./SchoolSearchClient";

export default function SchoolSearch({ schools, compact = false }: { schools: School[]; compact?: boolean }) {
  const featuredSlugs = new Set(getFeaturedSchools().map((school) => school.slug));
  const featuredSchools = schools.filter((school) => featuredSlugs.has(school.slug));

  return <SchoolSearchClient schools={compact ? schools : featuredSchools} compact={compact} />;
}
