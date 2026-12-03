import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/games/**/opengraph-image*": ["./public/logos/schools/*.*", "./assets/share/scorecard-bold.woff"],
    "/games/**/twitter-image*": ["./public/logos/schools/*.*", "./assets/share/scorecard-bold.woff"],
  },
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
};

export default nextConfig;
