import type { NextConfig } from "next";
const config: NextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
    staleTimes: { dynamic: 60, static: 180 },
  },
  outputFileTracingIncludes: { "/*": ["./public/forms/*.pdf"] },
};
export default config;
