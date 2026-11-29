import { describe, expect, it } from "vitest";
import { encodeProfile, parseSharedProfile, profileShareText, profileShareUrl } from "./share";
import type { Profile } from "./engine";

const gg: Profile = { birthYear: 2012, birthMonth: 5, region: "gyeonggi", district: "용인" };
const seoul: Profile = { birthYear: 2015, birthMonth: 1, region: "seoul", district: null };

describe("공유 링크", () => {
  it("프로필을 쿼리로 담았다가 그대로 되살린다", () => {
    expect(parseSharedProfile(`?${encodeProfile(gg)}`)).toEqual(gg);
    expect(parseSharedProfile(encodeProfile(seoul))).toEqual(seoul);
  });

  it("서울은 학군을 담지 않는다", () => {
    expect(encodeProfile({ ...seoul, district: "용인" })).toBe("y=2015&m=1&r=seoul");
  });

  it("범위 밖이거나 형식이 틀린 링크는 무시한다", () => {
    expect(parseSharedProfile("")).toBeNull();
    expect(parseSharedProfile("?y=2007&m=5&r=seoul")).toBeNull();
    expect(parseSharedProfile("?y=2021&m=5&r=seoul")).toBeNull();
    expect(parseSharedProfile("?y=2012&m=13&r=seoul")).toBeNull();
    expect(parseSharedProfile("?y=2012&m=5&r=busan")).toBeNull();
    expect(parseSharedProfile("?y=2012&m=5&r=gyeonggi")).toBeNull();
    expect(parseSharedProfile("?y=2012&m=5&r=gyeonggi&d=없는곳")).toBeNull();
    expect(parseSharedProfile("?y=2012.5&m=5&r=seoul")).toBeNull();
  });

  it("비평준화 지역도 공유된다", () => {
    const other: Profile = { ...gg, district: "그 외 지역" };
    expect(parseSharedProfile(profileShareUrl("https://x/", other).split("?")[1])).toEqual(other);
  });

  it("공유 문구에 학년과 대입 학년도가 들어간다", () => {
    const text = profileShareText(gg, { year: 2026, month: 11 });
    expect(text).toContain("2012년 5월생");
    expect(text).toContain("중2");
    expect(text).toContain("경기 용인");
    expect(text).toContain("2031학년도");
  });
});

describe("검색 페이지에서 넘어온 출생연도", () => {
  it("범위 안의 연도만 받는다", async () => {
    const { parseStartYear } = await import("./share");
    expect(parseStartYear("?start=2012")).toBe(2012);
    expect(parseStartYear("?start=2030")).toBeNull();
    expect(parseStartYear("?start=abc")).toBeNull();
    expect(parseStartYear("")).toBeNull();
  });
});
