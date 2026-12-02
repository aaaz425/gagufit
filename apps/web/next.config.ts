import type { NextConfig } from "next";

const sharpPaths = [
  "../../node_modules/.pnpm/sharp*/**",
  "../../node_modules/.pnpm/@img*/**",
];

const nextConfig: NextConfig = {
  reactCompiler: true,
  // 함수 trace에서 sharp 제외 - next/image를 안 쓰고 Vercel은 이미지 최적화를 플랫폼이 처리
  // next start 자체 호스팅은 node_modules 그대로라 영향 없음, tracing 결과만 쓰는 배포로 옮기면 다시 검토
  // "*"는 next-server 공통 trace, "/*"는 라우트별 trace라 둘 다 필요, 경로는 pnpm 실경로여야 걸림
  outputFileTracingExcludes: {
    "*": sharpPaths,
    "/*": sharpPaths,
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
