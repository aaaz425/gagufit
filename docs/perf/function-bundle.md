# 함수 번들 크기

배포당 함수 저장량 약 500MB를 약 110MB로 줄임 - 글꼴 폴더 trace 제거, sharp 제외
측정일 2026-12-02, Next 16.4.6 (Turbopack), 로컬 macOS 빌드 기준

## 전후 비교

같은 스크립트, `pnpm measure:functions`, 함수 후보 20개

| 항목                        |     이전 |     이후 |
| --------------------------- | -------: | -------: |
| 큰 함수 15개 각각 (압축)    |  31.2 MB |   6.8 MB |
| 작은 함수 5개 각각 (압축)   |  10.9 MB |   2.6 MB |
| 20개 합계 (압축)            | 522.4 MB | 115.3 MB |
| 큰 함수 각각 (원본)         |  72.0 MB |  21.2 MB |
| 글꼴 (함수당 압축)          |  19.2 MB |   3.1 MB |
| sharp·libvips (함수당 압축) |   8.4 MB |        0 |

- Vercel 기준 배포당 약 500MB → 약 110MB 추정 (큰 함수 15개 + 작은 함수 1개 가정)
- 남은 크기는 next 런타임 3.3MB, 글꼴 3.1MB가 대부분

## 채택안

- A. `site/og.tsx`에서 글꼴 3개를 파일 경로로 각각 지정
- C. `outputFileTracingExcludes`로 sharp·@img 제외, 설정 세부(키·경로)는 `apps/web/next.config.ts` 주석 참조
- 배포 쪽: main 외 브랜치 빌드 생략 (`docs/deploy.md` 8번)

## 남은 확인

- 머지 후 실제 배포의 함수 크기를 Vercel 대시보드와 대조 - 추정 약 110MB
- Vercel 빌드에서는 Next가 `NOW_BUILDER` 환경에서 sharp를 서버 trace에서 이미 뺄 수 있음 (`collect-build-traces`의 `hasNextSupport`), 그러면 C의 Vercel 효과는 작고 위 표의 sharp 감소는 로컬 측정 한정
- nft에 sharp 디렉터리 링크 항목이 남는데 Vercel 배포·런타임 오류가 없는지
- Ignored Build Step 적용 여부 (`docs/deploy.md` 8번)
- 대시보드 수동 배포 때 `VERCEL_GIT_COMMIT_REF`가 비면 빌드가 생략될 수 있음
- OG 이미지(`/share/[token]/opengraph-image`)가 배포에서 글꼴을 읽는지 확인

## 문제

- Vercel Hobby Functions Storage 한도 10GB, 한도 직전
- 배포 하나에 함수 16개, 각 약 32MB, 배포당 약 500MB
- 배포가 쌓일수록 저장량이 늘어 새 배포가 막힐 위험

## 원인

- 글꼴 폴더 통째 trace - 함수당 압축 19.2MB, 전체의 61%
  - `site/og.tsx`가 폴더 경로 + 변수 파일명으로 `readFile`해 정적 분석이 폴더 전체(otf 9개 + ttf 9개, 37MB)를 담음
  - 실제 쓰는 것은 Regular·Bold·ExtraBold 3개
  - 루트 `opengraph-image.tsx`가 모든 page에 묶임 - Next가 `alt`·`size`·`contentType` export를 읽는 메타데이터 모듈에서 이 파일을 import하고, 그 모듈이 루트 레이아웃을 쓰는 모든 page 번들에 들어감
  - 그래서 OG 라우트가 아닌 page 15개에도 글꼴이 들어감
- sharp·libvips - 함수당 압축 8.4MB
  - next 이미지 최적화가 optional로 require하는 패키지
  - `next/image`를 쓰지 않고, Vercel은 이미지 최적화를 자체 API(`/_vercel/image`)로 처리
- 문제 아님으로 확인 - three·@react-three·postprocessing·typescript·eslint·@next/swc는 서버 trace에 없음, Supabase·TanStack Query 등 번들 소스는 합쳐도 0.5MB 미만

## 후보와 선택

| 후보                                                             | 결정 | 이유                                                                   |
| ---------------------------------------------------------------- | ---- | ---------------------------------------------------------------------- |
| A. og.tsx에서 글꼴 3개를 파일 경로로 각각 지정                   | 채택 | 소스 한 파일, 설정 의존 없음, 빌드 후 nft에 3개만 남는 것 확인         |
| B. outputFileTracingExcludes로 글꼴 폴더를 OG 외 라우트에서 제외 | 버림 | A로 충분, Includes 우선순위·경로 매칭 위험, 설정이 소스와 따로 놀음    |
| C. outputFileTracingExcludes로 sharp·@img 제외                   | 채택 | 설정 한 곳, `next start` 자체 호스팅은 node_modules 그대로라 영향 없음 |
| `images.unoptimized: true`                                       | 버림 | 동작을 바꾸는 설정, trace 제외만으로 충분                              |

## 측정 방법

- `pnpm --filter @gagufit/web build` 후 `pnpm measure:functions` (`scripts/measure-functions.mjs`)
- `.next/server/**/*.nft.json`(함수별 파일 목록)과 `next-server.js.nft.json`(공통)을 실제 경로로 풀어 크기 합산
- 압축 크기 = 파일별 gzip 합, zip 근사
- 번들된 chunk는 소스맵 비율로 패키지별 크기 추정
- 옵션
  - `--no-base` 공통 trace 제외
  - `--expand-dirs` 디렉터리 항목 펼침
  - `--exclude=정규식` 제외 효과 추정
- CI는 build 뒤 Job Summary에 같은 표를 남김
- 검증 - 수정 전 측정치가 관찰값과 맞음
  - 큰 함수 15개 × 압축 31.2MB ≈ 관찰한 배포당 500MB, 함수당 32MB
  - nft의 디렉터리 항목을 펼치면 함수당 압축 70MB가 되어 관찰값과 안 맞음, 펼치지 않는 모델로 판단
- `output: "standalone"` 빌드로 교차 검증 - 82MB, 글꼴 37MB·next 20MB·libvips 17MB로 같은 구성
- 다른 도구와의 차이
  - Next 16.1+ `next experimental-analyze`(Turbopack Bundle Analyzer)는 모듈 그래프·번들 JS 분석용이라 nft로 함수에 복사되는 node_modules 파일(글꼴·네이티브 바이너리)은 안 보임, 그래서 nft 기반 스크립트를 씀
  - 정확한 Vercel 패키징은 Vercel CLI `vercel build` 후 `.vercel/output/functions/*.func` 크기로 볼 수 있으나 CLI 미사용
- 한계
  - 로컬 darwin 빌드, Vercel은 linux 바이너리라 sharp 크기가 조금 다름
  - Vercel이 nft를 묶는 방식(@vercel/next)은 소스 확인 못 함, 압축 합계 일치가 근거
  - Vercel 함수 16개와 nft 후보 20개 차이는 정적 prerender 라우트 때문으로 추정
  - 압축 크기는 근사
