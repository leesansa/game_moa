import type { NextConfig } from "next";
import { IMAGE_HOSTS } from "./src/lib/image-hosts";
import { WIDTHS } from "./src/lib/static-image";

// Cloudflare에 올릴 정적 사이트를 만들 때만 켠다 (.github/workflows/cloudflare.yml)
const isStatic = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  cacheComponents: !isStatic,
  partialPrefetching: !isStatic,
  // output: "export"는 cacheComponents와 함께 쓸 수 없다. 'use cache'만 따로 켠다
  ...(isStatic && { output: "export" as const, experimental: { useCache: true } }),
  images: isStatic ? {
    loader: "custom",
    loaderFile: "./src/lib/static-image.ts",
    imageSizes: WIDTHS.slice(0, -1),
    deviceSizes: WIDTHS.slice(-1),
  } : {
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
