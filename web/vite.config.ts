import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { buildPages, sitemapXml } from "./src/seo/pages";

/** 검색 유입용 정적 페이지(src/seo/pages.ts)와 sitemap.xml을 빌드할 때마다 만든다. */
function seoPages(): Plugin {
  return {
    name: "seo-pages",
    apply: "build",
    generateBundle() {
      const pages = buildPages();
      for (const p of pages) this.emitFile({ type: "asset", fileName: `${p.path}index.html`, source: p.html });
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemapXml(pages) });
    },
  };
}

// torajim.github.io에는 다른 서비스가 있으므로 프로젝트 사이트 경로(/showmethego3/)로 배포한다.
export default defineConfig({
  base: "/showmethego3/",
  plugins: [react(), seoPages()],
  server: { fs: { allow: [".."] } },
  // 학교 데이터(schools.json)는 학교 탭을 열 때만 따로 불러오는 큰 조각이라 경고 기준을 올린다.
  build: { chunkSizeWarningLimit: 1200 },
});
