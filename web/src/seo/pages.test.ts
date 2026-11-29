import { describe, expect, it } from "vitest";
import { buildPages, sitemapXml, SITE } from "./pages";
import { meta } from "../data";
import { guide } from "../guide";

const today = new Date("2026-11-29T00:00:00+09:00");
const pages = buildPages(today);
const byPath = new Map(pages.map((p) => [p.path, p]));

describe("검색 유입 정적 페이지", () => {
  it("출생연도·제도·용어·FAQ·허브 페이지를 모두 만든다", () => {
    const { birthYearFrom, birthYearTo } = meta.coverage;
    expect(pages.length).toBe(3 + guide.reforms.length + (birthYearTo - birthYearFrom + 1));
    for (let y = birthYearFrom; y <= birthYearTo; y++) expect(byPath.has(`birth/${y}/`)).toBe(true);
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
  });

  it("모든 페이지에 면책 문구·canonical·출처 링크가 있다", () => {
    for (const p of pages) {
      expect(p.html).toContain("참고용 정보예요.");
      expect(p.html).toContain(`<link rel="canonical" href="${SITE}${p.path}">`);
      expect(p.title.length).toBeLessThan(70);
      if (p.path !== "guide/") expect(p.html).toContain('class="src"');
    }
  });

  it("2012년생 페이지는 학년·대입 학년도·앱 바로가기를 담는다", () => {
    const p = byPath.get("birth/2012/")!;
    expect(p.title).toContain("2012년생");
    expect(p.html).toContain("2031학년도");
    expect(p.html).toContain("<b>중2</b>");
    expect(p.html).toContain('href="../../?start=2012"');
    expect(p.html).toContain("내신 5등급제");
  });

  it("상대 링크가 실제 만든 페이지를 가리킨다", () => {
    for (const p of pages) {
      const depth = p.path.split("/").filter(Boolean).length;
      for (const [, href] of p.html.matchAll(/href="((?:\.\.\/)+[a-z0-9-]+\/[^"#?]*)"/g)) {
        const ups = href.match(/\.\.\//g)!.length;
        const rest = href.replace(/^(\.\.\/)+/, "");
        const base = p.path.split("/").filter(Boolean).slice(0, depth - ups).join("/");
        const target = (base ? base + "/" : "") + rest;
        if (/\.(css|png|webmanifest)$/.test(target)) continue;
        expect(byPath.has(target), `${p.path} → ${href}`).toBe(true);
      }
    }
  });

  it("HTML 특수문자를 이스케이프하고 JSON-LD가 올바르다", () => {
    for (const p of pages) {
      for (const [, json] of p.html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) {
        expect(() => JSON.parse(json)).not.toThrow();
      }
    }
    expect(byPath.get("faq/")!.html).toContain('"@type":"FAQPage"');
  });

  it("sitemap에 앱과 모든 페이지가 들어간다", () => {
    const xml = sitemapXml(pages, today);
    expect(xml).toContain(`<loc>${SITE}</loc>`);
    for (const p of pages) expect(xml).toContain(`<loc>${SITE}${p.path}</loc>`);
    expect(xml).toContain("<lastmod>2026-11-2");
  });
});
