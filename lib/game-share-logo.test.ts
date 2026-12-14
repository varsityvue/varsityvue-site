import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import sharp from "sharp";
import { gameShareLogo } from "./game-share-logo";

const file = (slug: string) => path.join(process.cwd(), "public", "logos", "schools", slug + ".png");

test("Jayton gets a white rim and a translucent halo with no rectangular fill", async () => {
  const logo = await gameShareLogo(file("jayton"), "jayton");
  const { data, info } = await sharp(logo).raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.height, 196);
  assert.equal(info.channels, 4);
  let rim = 0, glow = 0, black = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = data.subarray(i, i + 4);
    if (r > 240 && g > 240 && b > 240) {
      if (a > 220) rim++;
      if (a > 15 && a < 150) glow++;
    }
    if (Math.max(r, g, b) < 40 && a === 255) black++;
    const x = (i / 4) % info.width, y = Math.floor(i / 4 / info.width);
    if (x === 0 || y === 0 || x === info.width - 1 || y === info.height - 1) assert.ok(a < 16);
  }
  assert.ok(rim > 500 && glow > 500 && black > 1000);
});

test("other school logos retain the original card rendering", async () => {
  const expected = await sharp(file("gordon")).resize(270, 196, { fit: "inside" }).png().toBuffer();
  const actual = await gameShareLogo(file("gordon"), "gordon");
  assert.ok(actual.equals(expected));
});
