import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import type { Spotlight } from "@/data/featured-athletes";
import { getSchoolLogoPath } from "@/data/school-logos";
import type { School } from "@/types/platform";

// The route prerenders this layout at build time. All assets come from the site.
async function badge(src: string, size: number) {
  const png = await sharp(path.join(process.cwd(), "public", src))
    .resize(size, size, { fit: "contain", background: "transparent" }).png().toBuffer();
  return "data:image/png;base64," + png.toString("base64");
}

export async function renderSpotlightCard(athlete: Spotlight, school: School) {
  const { name, number, classYear, positions, measurements, photos } = athlete;
  // Use the quotation marks available in the bundled scorecard font.
  const size = measurements.replaceAll("′", "'").replaceAll("″", '"');
  const logoPath = getSchoolLogoPath(school.slug);
  const [font, photo, logo, brand] = await Promise.all([
    readFile(path.join(process.cwd(), "assets/share/scorecard-bold.woff")),
    readFile(path.join(process.cwd(), "public", photos[0].src)),
    logoPath ? badge(logoPath, 230) : undefined,
    badge("/logos/varsityvue-logo.png", 120),
  ]);
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#0b080c", color: "#fff", fontFamily: "Scorecard", overflow: "hidden" }}>
      <img alt="" src={"data:image/jpeg;base64," + photo.toString("base64")} width={806}
        style={{ position: "absolute", top: -217, left: 490 }} />
      <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: 1200, height: 630, backgroundImage: "linear-gradient(105deg, #910e20 0%, #6b0817 32%, #330410 51%, rgba(42, 2, 12, 0) 64%)" }} />
      <div style={{ display: "flex", position: "absolute", top: -128, left: 288, fontSize: 625, letterSpacing: -32, color: "rgba(255,255,255,0.06)", transform: "skewX(-12deg)" }}>{number}</div>
      <div style={{ display: "flex", flexDirection: "column", width: 700, height: 630, padding: "56px 0 49px 58px" }}>
        <div style={{ display: "flex", alignItems: "center", height: 108 }}>
          {logo && <img src={logo} alt="" width={100} height={100} style={{ marginRight: 24 }} />}
          <div style={{ display: "flex", fontSize: 25, letterSpacing: 4, color: "#ffe4e6" }}>FEATURED ATHLETE</div>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", marginTop: 37, letterSpacing: -3, fontSize: Math.min(81, 895 / name.length) }}>
          {name}<span style={{ display: "flex", fontSize: 52, color: "#e8bfc6", letterSpacing: -2, marginLeft: 18, position: "relative", top: -6 }}>#{number}</span>
        </div>
        <div style={{ display: "flex", fontSize: 33, marginTop: 15, letterSpacing: -1 }}>
          {school.fullName}<span style={{ display: "flex", margin: "0 13px", color: "#d299a4" }}>·</span>Class of {classYear}
        </div>
        <div style={{ display: "flex", fontSize: 30, marginTop: 20, color: "#f8e1e5" }}>{positions} · {size}</div>
        <div style={{ display: "flex", position: "absolute", left: 0, bottom: 0, width: 620, height: 125, backgroundImage: "linear-gradient(90deg, #080809 0%, #080809 60%, rgba(8,8,9,0) 100%)", paddingLeft: 46, alignItems: "center", letterSpacing: -1.5, fontSize: 32 }}>
          <img alt="" src={brand} width={62} height={62} style={{ marginRight: 11 }} />
          VARSITY<span style={{ display: "flex", color: "#8B1020" }}>VUE</span>
        </div>
      </div>
    </div>,
    { width: 1200, height: 630, fonts: [{ name: "Scorecard", data: font, weight: 700 }] },
  );
}
