import withSerwistInit from "@serwist/next";
import { fileURLToPath } from "node:url";

const withSerwist = withSerwistInit({
  // Development routes change on demand; a cached worker can serve stale chunks.
  disable: process.env.NODE_ENV !== 'production',
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: fileURLToPath(new URL('.', import.meta.url)),
  webpack(config) {
    if (process.env.LODARIO_DISABLE_BUILD_CACHE === '1') config.cache = false;
    return config;
  },
};

export default withSerwist(nextConfig);
