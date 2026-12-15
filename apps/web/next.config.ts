import path from "node:path";
import type { NextConfig } from "next";

// Self-host (Coolify, Dockerfile) builds with NEXT_OUTPUT=standalone. Vercel leaves it unset.
const standalone = process.env.NEXT_OUTPUT === "standalone";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // packages/core ships TypeScript source (no build step).
  transpilePackages: ["@anv/core"],
  ...(standalone && {
    output: "standalone",
    // Trace from the monorepo root so @anv/core is included.
    outputFileTracingRoot: path.join(__dirname, "../.."),
  }),
};

export default nextConfig;
