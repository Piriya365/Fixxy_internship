import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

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
  async redirects() {
    // Old Vue routes first, then every URL without a locale goes to one: Thai if the visitor chose it
    // (NEXT_LOCALE cookie, set by the language switch), else English. Static files are left alone.
    const unprefixed = "/:path((?!en(?:/|$)|th(?:/|$)|_next/|image/|.*\\.[A-Za-z0-9]+$).+)";
    const thai = [{ type: "cookie" as const, key: "NEXT_LOCALE", value: "th" }];
    return [
      { source: "/cart", destination: "/checkout", permanent: true },
      { source: "/orders", destination: "/account", permanent: true },
      { source: "/", has: thai, destination: "/th", permanent: false },
      { source: "/", destination: "/en", permanent: false },
      { source: unprefixed, has: thai, destination: "/th/:path", permanent: false },
      { source: unprefixed, destination: "/en/:path", permanent: false },
    ];
  },
};

export default createNextIntlPlugin("./i18n/request.ts")(config);
