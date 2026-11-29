/**
 * 검색 유입용 정적 페이지. 앱(React)은 한 페이지 안에서 탭을 바꾸므로 검색엔진이 "2012년생 대입",
 * "내신 5등급제" 같은 검색어로 찾아올 길이 없다. 같은 data/*.json으로 가벼운 HTML을 빌드 때 만든다.
 * 모든 페이지에 출처 링크와 '참고용' 면책 문구를 넣는다.
 */
import { meta, rules, sourceById, type Rule, type Status } from "../data";
import { admissionYear, applies, buildStops, gradeAt, type Profile, type YearMonth } from "../engine";
import { faqIsMine, guide, reformApplies, type Faq, type ReformCard } from "../guide.ts"; // 확장자 명시: Guide.tsx와 대소문자만 다른 이름이라 vite 설정 번들러가 헷갈린다
import { formatDate, stopDate } from "../planner";

export const SITE = "https://torajim.github.io/showmethego3/";
const BRAND = "입시노선도";

export interface Page {
  /** 사이트 기준 경로. 끝은 항상 '/' (예: "birth/2012/") */
  path: string;
  title: string;
  description: string;
  html: string;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** path 깊이만큼 올라가 사이트 루트로 가는 상대 경로. */
const rootRel = (path: string) => "../".repeat(path.split("/").filter(Boolean).length) || "./";

const STATUS_LABEL: Record<Status, string> = { confirmed: "확인됨", needs_verification: "확인 중", planned: "예정" };
const statusTag = (s: Status) => `<span class="st ${s}">${STATUS_LABEL[s]}</span>`;

function sourcesHtml(ids: string[]): string {
  const list = ids.map((id) => sourceById.get(id)).filter((s) => !!s);
  if (!list.length) return "";
  return `<p class="src">출처: ${list
    .map(
      (s) =>
        `${s!.official ? '<b class="off">공식</b> ' : ""}<a href="${esc(s!.url)}" rel="noopener" target="_blank">${esc(
          s!.publisher,
        )} · ${esc(s!.title)}</a>${s!.date ? ` (${esc(s!.date)})` : ""}`,
    )
    .join(" / ")}</p>`;
}

interface Crumb {
  label: string;
  path: string;
}

function layout(opts: {
  path: string;
  title: string;
  h1: string;
  description: string;
  crumbs: Crumb[];
  body: string;
  cta: { text: string; href: string };
  jsonLd?: object[];
}): Page {
  const { path, title, description, crumbs } = opts;
  const root = rootRel(path);
  const url = SITE + path;
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ label: BRAND, path: "" }, ...crumbs].map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      item: SITE + c.path,
    })),
  };
  const ld = [breadcrumbLd, ...(opts.jsonLd ?? [])]
    .map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`)
    .join("\n");
  const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="${BRAND}">
<meta property="og:locale" content="ko_KR">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#F2F4F6">
<link rel="icon" href="${root}icon-192.png">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
<link rel="manifest" href="${root}manifest.webmanifest">
<link rel="stylesheet" href="${root}seo.css">
${ld}
</head>
<body>
<header class="top"><a class="brand" href="${root}">입시<b>노선도</b></a><a class="go" href="${esc(opts.cta.href)}">우리 아이로 보기</a></header>
<main>
<nav class="crumbs" aria-label="현재 위치"><a href="${root}">${BRAND}</a>${crumbs
    .map((c, i) =>
      i === crumbs.length - 1 ? ` › <span>${esc(c.label)}</span>` : ` › <a href="${root}${c.path}">${esc(c.label)}</a>`,
    )
    .join("")}</nav>
<h1>${opts.h1}</h1>
${opts.body}
<a class="cta" href="${esc(opts.cta.href)}">${esc(opts.cta.text)}</a>
<aside class="notice"><b>참고용 정보예요.</b> ${esc(meta.disclaimer)} 자료 기준일 ${esc(meta.lastReviewed)}.</aside>
${footerNav(root)}
</main>
</body>
</html>
`;
  return { path, title, description, html };
}

function footerNav(root: string): string {
  const { birthYearFrom, birthYearTo } = meta.coverage;
  const years: string[] = [];
  for (let y = birthYearFrom; y <= birthYearTo; y++) years.push(`<a href="${root}birth/${y}/">${y}년생</a>`);
  return `<footer class="more">
<h2>출생연도별 입시 안내</h2><p class="years">${years.join("")}</p>
<h2>제도 한눈에</h2><p>${guide.reforms.map((r) => `<a href="${root}reform/${r.id}/">${esc(r.title)}</a>`).join("")}<a href="${root}terms/">입시 용어 사전</a><a href="${root}faq/">자주 묻는 질문</a></p>
</footer>`;
}

// ───────── 출생연도별 페이지 ─────────

const SEOUL = (y: number): Profile => ({ birthYear: y, birthMonth: 3, region: "seoul", district: null });

function ruleItem(r: Rule): string {
  return `<li><h3>${esc(r.title)} ${statusTag(r.status)}</h3><p>${esc(r.summary)}</p>${
    r.note ? `<p class="note">${esc(r.note)}</p>` : ""
  }${sourcesHtml(r.sources)}</li>`;
}

function faqItem(f: Faq): string {
  return `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p><ul>${f.points
    .map((p) => `<li>${esc(p)}</li>`)
    .join("")}</ul>${f.tip ? `<p class="tip">${esc(f.tip)}</p>` : ""}${sourcesHtml(f.sources)}</details>`;
}

function birthPage(y: number, now: YearMonth): Page {
  const path = `birth/${y}/`;
  const adm = admissionYear(y);
  const grade = gradeAt(y, now);
  const kr = rules.filter((r) => applies(r, { birthYear: y, region: "seoul" }) && r.regions.includes("KR"));
  const seoulOnly = rules.filter((r) => !r.regions.includes("KR") && applies(r, { birthYear: y, region: "seoul" }));
  const ggOnly = rules.filter((r) => !r.regions.includes("KR") && applies(r, { birthYear: y, region: "gyeonggi" }));
  const reforms = guide.reforms.filter((c) => reformApplies(c, y));
  const faqs = guide.faq.filter((f) => faqIsMine(f, y));
  const stops = buildStops(SEOUL(y), rules);
  const keyTags = kr.filter((r) => r.id !== "school-entry-age").map((r) => r.title);

  const timeline = stops
    .map((s) => {
      const exact = stopDate(s);
      const text =
        s.key === "high-apply"
          ? "과학고·외고·국제고·자사고·일반고 중 어디에 지원할지 정하는 시기예요. 서울과 경기(평준화·비평준화)는 선발 방식이 달라요. 아래 '지역별로 다른 점'을 보세요."
          : s.text;
      return `<li${s.big ? ' class="big"' : ""}><span class="when">${s.year}.${String(s.month).padStart(2, "0")}${
        exact ? ` · <b>${esc(formatDate(exact.date))}</b>` : ""
      }</span><b>${esc(s.title)}</b><p>${esc(text)}</p>${s.alert ? `<p class="alert">${esc(s.alert)}</p>` : ""}</li>`;
    })
    .join("");

  const title = `${y}년생 입시 총정리 · ${adm}학년도 대입까지 | ${BRAND}`;
  const description = `${y}년생(${now.year}년 ${now.month}월 ${grade})은 ${y + 16}년 고1, ${adm}학년도 대입을 치러요. ${
    keyTags.slice(0, 3).join(", ") || "적용 제도"
  } 등 중학교 배정부터 대입까지 서울·경기 기준으로 출처와 함께 정리했어요.`;

  const body = `<p class="lead">${y}년생은 ${now.year}년 ${now.month}월 현재 <b>${esc(grade)}</b>이고, <b>${adm}학년도</b> 대입(${
    adm - 1
  }년 11월 수능)을 치러요.</p>
<dl class="facts">
<div><dt>초등학교 입학</dt><dd>${y + 7}년 3월</dd></div>
<div><dt>중학교 입학</dt><dd>${y + 13}년 3월</dd></div>
<div><dt>고등학교 입학</dt><dd>${y + 16}년 3월</dd></div>
<div><dt>수능 응시</dt><dd>${adm - 1}년 11월</dd></div>
</dl>
${keyTags.length ? `<p class="tags">${keyTags.map((t) => `<span>${esc(t)}</span>`).join("")}</p>` : ""}
<section><h2>${y}년생 입시 노선도</h2><ol class="timeline">${timeline}</ol>
<p class="note">날짜가 굵게 표시된 일정은 발표된 날짜예요. 나머지는 예년 시기 기준이에요.</p></section>
<section><h2>${y}년생에게 해당하는 제도</h2><ul class="rules">${kr.map(ruleItem).join("")}</ul></section>
${
  seoulOnly.length || ggOnly.length
    ? `<section><h2>지역별로 다른 점</h2>${
        seoulOnly.length ? `<h3 class="region">서울이라면</h3><ul class="rules">${seoulOnly.map(ruleItem).join("")}</ul>` : ""
      }${ggOnly.length ? `<h3 class="region">경기라면</h3><ul class="rules">${ggOnly.map(ruleItem).join("")}</ul>` : ""}</section>`
    : ""
}
${
  reforms.length
    ? `<section><h2>${y}년생이 겪는 제도 변화</h2><ul class="cards">${reforms
        .map((c) => `<li><a href="../../reform/${c.id}/"><b>${esc(c.title)}</b><span>${esc(c.oneLine)}</span></a></li>`)
        .join("")}</ul></section>`
    : ""
}
${faqs.length ? `<section><h2>${y}년생 부모님이 자주 묻는 질문</h2>${faqs.map(faqItem).join("")}</section>` : ""}
<nav class="pager">${y > meta.coverage.birthYearFrom ? `<a href="../${y - 1}/">‹ ${y - 1}년생</a>` : "<span></span>"}${
    y < meta.coverage.birthYearTo ? `<a href="../${y + 1}/">${y + 1}년생 ›</a>` : ""
  }</nav>`;

  return layout({
    path,
    title,
    description,
    h1: `${y}년생 입시 노선도<small>중학교 배정부터 ${adm}학년도 대입까지</small>`,
    crumbs: [
      { label: "출생연도별 안내", path: "guide/" },
      { label: `${y}년생`, path },
    ],
    body,
    cta: { text: `${y}년생 우리 아이 노선도 만들기 (생월·지역만 고르면 돼요)`, href: `../../?start=${y}` },
    jsonLd: faqs.length ? [faqLd(faqs)] : [],
  });
}

// ───────── 제도 카드 ─────────

function reformPage(c: ReformCard): Page {
  const path = `reform/${c.id}/`;
  const { birthYearFrom, birthYearTo } = meta.coverage;
  const years: number[] = [];
  for (let y = Math.max(c.fromBirthYear, birthYearFrom); y <= birthYearTo; y++) years.push(y);
  const body = `<p class="lead">${esc(c.oneLine)} ${statusTag(c.status)}</p>
<p class="from">${esc(c.fromLabel)}</p>
${c.big.before || c.big.after ? `<p class="big">${c.big.before ? `<s>${esc(c.big.before)}</s> → ` : ""}<b>${esc(c.big.after)}</b></p>` : ""}
<dl class="points">${c.points.map((p) => `<div><dt>${esc(p.label)}</dt><dd>${esc(p.text)}</dd></div>`).join("")}</dl>
<p class="tip">${esc(c.tip)}</p>
${sourcesHtml(c.sources)}
<section><h2>해당하는 출생연도</h2><p class="years">${years.map((y) => `<a href="../../birth/${y}/">${y}년생</a>`).join("")}</p></section>`;
  return layout({
    path,
    title: `${c.title} 정리 · 언제부터, 무엇이 바뀌나 | ${BRAND}`,
    description: `${c.oneLine} ${c.fromLabel}. ${c.points.map((p) => p.label).join("·")}을 출처와 함께 쉽게 정리했어요.`,
    h1: esc(c.title),
    crumbs: [
      { label: "제도 한눈에", path: "guide/" },
      { label: c.title, path },
    ],
    body,
    cta: { text: "우리 아이에게 해당하는지 노선도로 보기", href: "../../#guide" },
  });
}

// ───────── 용어 사전·FAQ ─────────

const termId = (t: string) => "t-" + encodeURIComponent(t).replace(/%/g, "").toLowerCase();

function termsPage(): Page {
  const path = "terms/";
  const body = `<p class="lead">입시 기사와 설명회에서 자주 나오는 말 ${guide.terms.length}개를 쉽게 풀었어요.</p>
<p class="toc">${guide.terms.map((t) => `<a href="#${termId(t.term)}">${esc(t.term)}</a>`).join("")}</p>
${guide.termGroups
  .map((g) => {
    const list = guide.terms.filter((t) => t.group === g);
    if (!list.length) return "";
    return `<section><h2>${esc(g)}</h2><dl class="gloss">${list
      .map(
        (t) =>
          `<div id="${termId(t.term)}"><dt>${esc(t.term)}${t.aka ? ` <small>${esc(t.aka)}</small>` : ""} ${statusTag(
            t.status,
          )}</dt><dd>${esc(t.text)}${sourcesHtml(t.sources)}</dd></div>`,
      )
      .join("")}</dl></section>`;
  })
  .join("")}`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: "입시 용어 사전",
    url: SITE + path,
    hasDefinedTerm: guide.terms.map((t) => ({
      "@type": "DefinedTerm",
      name: t.term,
      description: t.text,
      url: `${SITE}${path}#${termId(t.term)}`,
    })),
  };
  return layout({
    path,
    title: `입시 용어 사전 · 수시, 정시, 학종, 세특, 5등급제 뜻 | ${BRAND}`,
    description: `${guide.terms
      .slice(0, 8)
      .map((t) => t.term)
      .join(", ")} 등 입시 용어 ${guide.terms.length}개의 뜻을 출처와 함께 쉽게 정리했어요.`,
    h1: "입시 용어 사전",
    crumbs: [
      { label: "제도 한눈에", path: "guide/" },
      { label: "입시 용어 사전", path },
    ],
    body,
    cta: { text: "우리 아이 입시 노선도 보기", href: "../#guide" },
    jsonLd: [ld],
  });
}

function faqLd(list: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: list.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: [f.a, ...f.points].join(" ") },
    })),
  };
}

function faqPage(): Page {
  const path = "faq/";
  return layout({
    path,
    title: `입시 자주 묻는 질문 · 5등급제, 재수, 고교학점제 | ${BRAND}`,
    description: `${guide.faq
      .slice(0, 3)
      .map((f) => f.q)
      .join(" ")} 학부모가 자주 묻는 입시 질문에 출처와 함께 답했어요.`,
    h1: "학부모가 자주 묻는 입시 질문",
    crumbs: [
      { label: "제도 한눈에", path: "guide/" },
      { label: "자주 묻는 질문", path },
    ],
    body: guide.faq.map(faqItem).join(""),
    cta: { text: "우리 아이 입시 노선도 보기", href: "../" },
    jsonLd: [faqLd(guide.faq)],
  });
}

function hubPage(now: YearMonth): Page {
  const path = "guide/";
  const { birthYearFrom, birthYearTo } = meta.coverage;
  const rows: string[] = [];
  for (let y = birthYearTo; y >= birthYearFrom; y--) {
    rows.push(
      `<li><a href="../birth/${y}/"><b>${y}년생</b><span>지금 ${esc(gradeAt(y, now))} · ${admissionYear(y)}학년도 대입</span></a></li>`,
    );
  }
  const body = `<p class="lead">아이 출생연도를 고르면 중학교 배정부터 대입까지 해당하는 제도와 일정을 볼 수 있어요. 서울·경기, ${birthYearFrom}~${birthYearTo}년생 기준이에요.</p>
<section><h2>출생연도별 안내</h2><ul class="cards years-list">${rows.join("")}</ul></section>
<section><h2>제도 한눈에</h2><ul class="cards">${guide.reforms
    .map((c) => `<li><a href="../reform/${c.id}/"><b>${esc(c.title)}</b><span>${esc(c.oneLine)}</span></a></li>`)
    .join("")}<li><a href="../terms/"><b>입시 용어 사전</b><span>수시·정시·학종·세특 등 ${guide.terms.length}개</span></a></li><li><a href="../faq/"><b>자주 묻는 질문</b><span>${
    guide.faq.length
  }개 질문과 답</span></a></li></ul></section>`;
  return layout({
    path,
    title: `출생연도별 입시 안내 · ${birthYearFrom}~${birthYearTo}년생 | ${BRAND}`,
    description: `${birthYearFrom}년생부터 ${birthYearTo}년생까지, 출생연도마다 달라지는 내신·수능·대입 제도와 일정을 서울·경기 기준으로 정리했어요.`,
    h1: "출생연도별 입시 안내",
    crumbs: [{ label: "출생연도별 안내", path }],
    body,
    cta: { text: "우리 아이 입시 노선도 만들기", href: "../" },
  });
}

export function buildPages(today: Date = new Date()): Page[] {
  const now: YearMonth = { year: today.getFullYear(), month: today.getMonth() + 1 };
  const { birthYearFrom, birthYearTo } = meta.coverage;
  const pages: Page[] = [hubPage(now), termsPage(), faqPage(), ...guide.reforms.map(reformPage)];
  for (let y = birthYearFrom; y <= birthYearTo; y++) pages.push(birthPage(y, now));
  return pages;
}

export function sitemapXml(pages: Page[], today: Date = new Date()): string {
  const lastmod = today.toISOString().slice(0, 10);
  const urls = ["", ...pages.map((p) => p.path)]
    .map((p) => `  <url><loc>${SITE}${p}</loc><lastmod>${lastmod}</lastmod></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
