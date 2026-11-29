import { meta } from "./data";
import { GG_EQUALIZED, GG_OTHER, admissionYear, gradeAt, regionLabel, type Profile, type YearMonth } from "./engine";

/**
 * 공유 링크: 아이 정보는 평소 기기에만 저장하고, 사용자가 '우리 아이 노선도'를 공유하기로 고를 때만
 * 링크의 쿼리(?y=2012&m=5&r=gyeonggi&d=용인)에 담는다.
 */
const DISTRICTS: readonly string[] = [...GG_EQUALIZED, GG_OTHER];

export function encodeProfile(p: Profile): string {
  const q = new URLSearchParams({ y: String(p.birthYear), m: String(p.birthMonth), r: p.region });
  if (p.region === "gyeonggi" && p.district) q.set("d", p.district);
  return q.toString();
}

/** 쿼리 문자열에서 공유된 프로필을 읽는다. 범위 밖이거나 형식이 틀리면 null. */
export function parseSharedProfile(search: string): Profile | null {
  const q = new URLSearchParams(search);
  const y = Number(q.get("y"));
  const m = Number(q.get("m"));
  const r = q.get("r");
  const d = q.get("d");
  const { birthYearFrom, birthYearTo } = meta.coverage;
  if (!Number.isInteger(y) || y < birthYearFrom || y > birthYearTo) return null;
  if (!Number.isInteger(m) || m < 1 || m > 12) return null;
  if (r === "seoul") return { birthYear: y, birthMonth: m, region: "seoul", district: null };
  if (r === "gyeonggi" && d && DISTRICTS.includes(d)) return { birthYear: y, birthMonth: m, region: "gyeonggi", district: d };
  return null;
}

/** ?start=2012 처럼 출생연도만 넘어온 경우(검색 유입 페이지의 버튼). */
export function parseStartYear(search: string): number | null {
  const y = Number(new URLSearchParams(search).get("start"));
  const { birthYearFrom, birthYearTo } = meta.coverage;
  return Number.isInteger(y) && y >= birthYearFrom && y <= birthYearTo ? y : null;
}

/** 배포 경로 기준 사이트 주소(쿼리·해시 없음). */
export function siteUrl(loc: { origin: string; pathname: string }): string {
  return loc.origin + loc.pathname;
}

export function profileShareUrl(base: string, p: Profile): string {
  return `${base}?${encodeProfile(p)}`;
}

export function profileShareText(p: Profile, now: YearMonth): string {
  const y = p.birthYear;
  return `${y}년 ${p.birthMonth}월생(지금 ${gradeAt(y, now)}, ${regionLabel(p)}) 아이는 ${admissionYear(y)}학년도 대입을 치러요. 중학교 배정부터 대입까지 노선도로 확인해 보세요.`;
}

export const SITE_SHARE_TEXT = "아이 생년월과 사는 지역만 넣으면 중학교 배정부터 대입까지 우리 아이 입시 노선도를 보여줘요.";

export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

/** 휴대폰에서는 시스템 공유창(카카오톡 등), 지원하지 않는 브라우저에서는 링크 복사. */
export async function shareLink(title: string, text: string, url: string): Promise<ShareResult> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return "copied";
  } catch {
    return "failed";
  }
}
