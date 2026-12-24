import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    const noIndex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    // These variants use the same static homepage shell. Keep auth and navigation untouched.
    return [
      ...["workspace", "demo", "add", "cloud", "auth", "findRole", "findCity"].map(key => ({ source: "/", has: [{ type: "query" as const, key }], headers: noIndex })),
      { source: "/radar/unsubscribe", headers: noIndex },
    ];
  },
};

export default nextConfig;
