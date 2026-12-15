import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { getFeaturedAthlete } from "@/data/featured-athletes";
import { getSchoolBySlug } from "@/lib/schools";

test("Jaden Scott’s feature is limited to Bremond’s 2026 hub", () => {
  assert.equal(getFeaturedAthlete("windthorst", 2026), null);
  assert.equal(getFeaturedAthlete("bremond", 2027), null);
  assert.equal(getFeaturedAthlete("bremond", 2025), null);
  const school = getSchoolBySlug("bremond")!;
  const feature = getFeaturedAthlete(school.slug, 2026)!;
  assert.equal(feature.anchor, "jaden-scott-2026");
  assert.equal(feature.classYear, 2028);
  assert.equal(feature.hudl, "https://www.hudl.com/profile/23198732/Jaden-Scott");
  assert.deepEqual(
    feature.photos.map((photo) => photo.label),
    ["Game action", "Celebration", "Trophy"],
  );
  for (const photo of feature.photos) {
    assert.ok(photo.alt && existsSync(`public${photo.src}`));
  }
});

test("touchdowns include both returns while scrimmage yards exclude returns", () => {
  const feature = getFeaturedAthlete("bremond", 2026)!;
  assert.equal(feature.through, "15 games through the state semifinal");
  assert.deepEqual(feature.rushing, { yards: 1866, touchdowns: 39 });
  assert.deepEqual(feature.receiving, { yards: 404, touchdowns: 5 });
  assert.equal(feature.interceptionTDs, 1);
  assert.equal(feature.kickoffTDs, 1);
  assert.equal(feature.totalTDs, 46);
  assert.equal(feature.scrimmageYards, 2270);
});
