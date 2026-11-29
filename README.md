# showmethego3

아이의 **생년월**과 **사는 지역**을 넣으면 중학교 → 고등학교 → 대학까지 챙겨야 할 입시 제도와 전략을 한눈에 보여주는 서비스입니다.
배포 주소(예정): https://torajim.github.io/showmethego3/

> ⚠️ 이 서비스의 입시 정보는 공개 자료를 정리한 **참고용**입니다. 입시 제도와 학교별 전형은 수시로 바뀌고 개인 상황에 따라 적용이 다를 수 있으니, 최종 결정 전에는 반드시 교육청·대학의 공식 모집요강과 학교 선생님을 통해 직접 확인하세요.

## 진행 단계

1. 입시 제도 데이터 정리 ✓
2. 전략 엔진과 모바일 UI (TypeScript + React) ✓
3. **GitHub Pages 웹 MVP + 입시 뉴스(하루 1회 자동 수집, 수동 실행 가능)** ← 현재
4. 전국 확장, 앱(PWA → 스토어), SEO, 학원용 자료

첫 버전 범위: **서울·경기**, **2008~2020년생**.

## 데이터 구조 (`data/`)

| 파일 | 내용 |
|---|---|
| `meta.json` | 서비스 범위, 지역 코드, 상태 라벨, 면책 문구 |
| `sources.json` | 모든 근거 자료(발행처·날짜·URL·공식 여부) |
| `rules.json` | 출생연도·지역별로 적용되는 제도 규칙 |
| `school_types.json` | 고교 유형(영재학교·과고·외고/국제고·자사고·일반고·특성화고) |
| `university_tracks.json` | 대입 전형 유형(교과·종합·논술·정시·지역인재·지역의사) |
| `stats.json` | 통계 탭 수치(고교 유형별 경쟁률, 수시·정시 비율, 2028 개편 전후). 모든 수치에 `sources` 필수 |
| `guide.json` | 제도 탭 콘텐츠: 제도 카드 3장(2028 대입 개편·고교학점제·내신 5등급제), 입시 용어 사전, 자주 묻는 질문. 모든 항목에 `sources` 필수 |
| `calendar.json` | 학년·월별 일정과 할 일. 발표된 날짜(`exact`)는 `sources` 필수, `regions`·`yearFrom`/`yearTo`로 지역·연도 한정 |
| `generated/cohorts.json` | 출생연도별 입학 연도와 적용 규칙 목록(자동 생성) |

각 항목에는 `status`가 있습니다.

- `confirmed`: 공식 발표나 보도로 확인됨
- `needs_verification`: 큰 틀은 맞지만 세부 수치를 원문으로 확인하는 중 (화면에 "확인 중" 표시)
- `planned`: 발표된 예정 사항

## 사용법 (Python 3.11+, 표준 라이브러리만 사용)

```bash
python scripts/admissions.py validate     # 데이터 검증
python scripts/admissions.py build        # data/generated/cohorts.json 재생성
python scripts/admissions.py show 2012 gyeonggi
python -m unittest discover -s tests
```

규칙을 고치거나 추가하면 `build`를 다시 실행해 생성 파일도 함께 커밋하세요. CI가 확인합니다.

## 웹 앱 (`web/`)

```bash
cd web
npm install
npm run dev      # http://localhost:5173/showmethego3/
npm test         # 전략 엔진 테스트
npm run build    # web/dist
```

- `src/engine.ts`: 생년월·지역 → 노선도 역, 세대 키워드, 남은 기간 계산 (순수 함수)
- `src/App.tsx`: 노선도 / 갈림길 / 통계 / 제도 / 뉴스 / 학교 탭, 3단계 입력, 근거 바텀시트
- `src/share.ts`: 공유 링크(`?y=2012&m=5&r=gyeonggi&d=용인`) 만들기·읽기. 아이 정보는 사용자가 '우리 아이 노선도 보내기'를 고를 때만 링크에 담긴다.
- `src/install.ts`, `public/sw.js`, `public/manifest.webmanifest`: 홈 화면 설치(PWA)와 오프라인 캐시. 서비스 워커 범위는 `/showmethego3/`로 한정.
- `src/seo/pages.ts`: 검색 유입용 정적 페이지(`guide/`, `birth/2008~2020/`, `reform/<id>/`, `terms/`, `faq/`)와 `sitemap.xml`을 빌드 때 `data/*.json`으로 생성. 스타일은 `public/seo.css`. 페이지의 '우리 아이로 보기'는 `?start=연도`로 앱 온보딩을 연다.
- `public/og.png`: 카카오톡·SNS 링크 미리보기 이미지(1200×630). `sitemap.xml`은 빌드 때 자동 생성.
- `data/*.json`을 빌드 시점에 그대로 가져다 씁니다.

### 배포

`main`에 머지되면 `.github/workflows/pages.yml`이 https://torajim.github.io/showmethego3/ 로 배포합니다(Actions 탭에서 수동 실행도 가능).
처음 한 번은 저장소 **Settings → Pages → Source**를 **GitHub Actions**로 바꿔야 합니다. 기존 torajim.github.io 사이트와 다른 저장소에는 영향을 주지 않습니다.

## 입시 뉴스 (`data/news.json`)

- `scripts/fetch_news.py`가 Google 뉴스 RSS 검색으로 최근 30일 입시 기사를 모읍니다. 제목·언론사·발행 시각·원문 링크만 저장합니다.
- 대한민국 정책브리핑, 교육부, 교육청, 평가원, 대교협 출처는 `official: true`로 표시되어 화면에 "공식" 배지가 붙습니다.
- `.github/workflows/news.yml`이 매일 06:00(KST)에 수집하고, 바뀐 내용이 있으면 `main`에 커밋한 뒤 사이트를 다시 배포합니다.
- 바로 갱신하려면 Actions → **news** → **Run workflow**를 누르세요.

## 우리 동네 학교 (`data/schools.json`)

- `scripts/fetch_schools.py`가 [학교알리미](https://www.schoolinfo.go.kr) 공시정보 OpenAPI에서 서울·경기 중·고등학교 기본 정보(학생·학급·교원 수, 전입·전출, 동아리, 설립·남녀공학·고교 유형)를 모은다. 출처: 공공누리 제1유형(출처표시).
- 인증키는 저장소 Secrets의 `SCHOOLINFO_API_KEY`. 2026년 이후 발급 키는 시·군·구 코드가 필수라서 시·군·구마다 호출한다.
- `.github/workflows/schools.yml`: 매월 2일 06:30 KST, 수집 스크립트가 main에 들어올 때, Actions의 "Run workflow"로 실행. 바뀐 내용이 있으면 커밋하고 사이트를 다시 배포한다.
- 진학 실적·학업성취처럼 학교 서열로 읽힐 수 있는 정보는 다루지 않는다.

## 통계 탭 (`data/stats.json`)

- 고교 유형별 평균 경쟁률(종로학원 집계 보도), 대입 수시·정시 비율(대교협 시행계획), 2028 대입 개편 전후 비교를 보여준다.
- 수치마다 `sources`(sources.json의 id)가 있어야 하고, 다른 해 기사에 함께 보도된 값처럼 원자료 확인이 남은 수치는 `status: needs_verification` + `note`로 둔다(차트에서 속 빈 점). `python scripts/admissions.py validate`가 확인한다.
- 갱신 시기: 영재학교 5~6월, 과학고 9월, 외고·국제고·자사고 12월, 대입 시행계획 4월 말.
- 학교 탭의 지도는 OpenStreetMap 타일(Leaflet)을 쓴다. 트래픽이 크게 늘면 OSM 타일 이용 정책에 맞춰 별도 타일 제공처로 바꿔야 한다.
