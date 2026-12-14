import sharp from "sharp";

// Social cards are rendered to PNG. Browser drop shadows don't reach this image.
export async function gameShareLogo(file: string, slug: string | undefined) {
  const logo = sharp(file);
  if (slug !== "jayton") {
    return logo.resize(270, 196, { fit: "inside" }).png().toBuffer();
  }

  // Leave room for the halo inside the existing logo box.
  const image = await logo.resize(258, 184, { fit: "inside" })
    .extend({ top: 6, bottom: 6, left: 6, right: 6, background: "transparent" })
    .png().toBuffer();
  const { data: mask, info: { width, height } } = await sharp(image)
    .ensureAlpha().extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });
  const raw = { width, height, channels: 1 as const };

  // Trace the transparent silhouette with a tight white rim and a softer falloff.
  const layer = async (blur: number, gain: number) => {
    const alpha = await sharp(mask, { raw }).greyscale().blur(blur)
      .linear(gain, 0).raw().toBuffer();
    return sharp({ create: { width, height, channels: 3, background: "white" } })
      .joinChannel(alpha, { raw }).png().toBuffer();
  };
  const [rim, halo] = await Promise.all([layer(2.3, 10), layer(6, 1.4)]);
  return sharp(halo).composite([{ input: rim }, { input: image }]).png().toBuffer();
}
