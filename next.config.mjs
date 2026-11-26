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
  ...(process.env.NODE_ENV === 'development' ? {
    // A production preview may have installed its worker on this same origin.
    async rewrites() {
      return { beforeFiles: [{ source: '/sw.js', destination: '/unregister-dev-worker.js' }] };
    },
  } : {}),
  webpack(config) {
    if (process.env.LODARIO_DISABLE_BUILD_CACHE === '1') config.cache = false;
    return config;
  },
};

export default withSerwist(nextConfig);
