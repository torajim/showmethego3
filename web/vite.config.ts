import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

export const SITE = "https://torajim.github.io/showmethego3/";

/** 검색엔진용 sitemap.xml을 빌드할 때마다 만든다(lastmod = 빌드 날짜). */
function sitemap(): Plugin {
  return {
    name: "sitemap",
    apply: "build",
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      const urls = [SITE].map((loc) => `  <url><loc>${loc}</loc><lastmod>${today}</lastmod></url>`).join("\n");
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      });
    },
  };
}

// torajim.github.io에는 다른 서비스가 있으므로 프로젝트 사이트 경로(/showmethego3/)로 배포한다.
export default defineConfig({
  base: "/showmethego3/",
  plugins: [react(), sitemap()],
  server: { fs: { allow: [".."] } },
  // 학교 데이터(schools.json)는 학교 탭을 열 때만 따로 불러오는 큰 조각이라 경고 기준을 올린다.
  build: { chunkSizeWarningLimit: 1200 },
});
