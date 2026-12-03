import type { NextConfig } from "next";

// Remote product images are only optimized for hosts listed in NEXT_PUBLIC_IMAGE_HOSTS (comma separated).
// With none configured, remotePatterns stays empty and remote URLs are rendered unoptimized.
const imageHosts = (process.env.NEXT_PUBLIC_IMAGE_HOSTS ?? "")
  .split(",")
  .map((h) => h.trim())
  .filter(Boolean);

const config: NextConfig = {
  // @fixxy/shared is built to dist (ESM) but keep it in the Next compile graph so edits show up in dev.
  transpilePackages: ["@fixxy/shared"],
  images: {
    remotePatterns: imageHosts.map((hostname) => ({ protocol: "https" as const, hostname })),
  },
  // Old Vue routes.
  async redirects() {
    return [
      { source: "/cart", destination: "/checkout", permanent: true },
      { source: "/orders", destination: "/account", permanent: true },
    ];
  },
};

export default config;
