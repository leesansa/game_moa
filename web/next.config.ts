import type { NextConfig } from "next";
import { IMAGE_HOSTS } from "./src/lib/image-hosts";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: IMAGE_HOSTS.map((hostname) => ({ protocol: "https", hostname })),
    // 공지 그림은 바뀌지 않으므로 오래 두고, 크기 종류를 줄여 Vercel 무료 변환 횟수를 아낀다
    minimumCacheTTL: 2678400,
    deviceSizes: [640, 1080],
    imageSizes: [128, 256],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
