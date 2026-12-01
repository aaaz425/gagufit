# 배포

Supabase 운영 프로젝트 + Vercel + gagufit.com
"직접" = 사용자가 대시보드·콘솔에서 할 일, 나머지는 저장소에 이미 있음

## 순서

1. Supabase 운영 프로젝트 생성 - 직접
   - 리전 Northeast Asia (Seoul) `ap-northeast-2`
   - DB 비밀번호는 비밀번호 관리자에 보관, 저장소 커밋 금지
2. 프로젝트 연결 - 직접
   - `supabase login` → `supabase link --project-ref <ref>`
3. 마이그레이션 적용
   - `supabase projects list`로 LINKED 표시가 운영 프로젝트 ref인지 먼저 확인 (이 PC의 CLI는 다른 ref에 link돼 있을 수 있음)
   - `supabase db push`
   - `supabase/migrations`의 SQL만 적용, 대시보드에서 스키마 수정 금지
   - pg_cron 확장은 마이그레이션이 켬 (`20261109000001_cleanup_anonymous_users.sql`)
4. 운영 Auth 설정 - 직접, 대시보드
   - Authentication > Sign In / Providers > Allow anonymous sign-ins 켜기
   - Authentication > URL Configuration
     - Site URL `https://gagufit.com`
     - Redirect URLs `https://gagufit.com/auth/callback` - 정확한 주소만, 기존 `https://gagufit.com/**` 와일드카드는 삭제
   - Authentication > Rate Limits에서 익명 가입 제한 확인 - 이번엔 CAPTCHA 없이 속도 제한으로만 막음
   - 대시보드를 고른 이유
     - `supabase config push`는 `config.toml`의 auth 전체를 운영에 덮어씀 (rate limit·이메일 등 포함)
     - `config.toml`은 로컬 값(127.0.0.1)이라 `[remotes.*]` 오버라이드·`env()` 치환을 따로 관리해야 함
     - 바꿀 값이 3개뿐이라 대시보드가 단순하고 안전
5. 소셜 로그인 - 직접, 시크릿은 Supabase 대시보드에만 입력 (웹 코드·Vercel 환경변수 금지)
   - 카카오 (developers.kakao.com)
     - 앱 생성 → 앱 > 플랫폼 키에서 REST API 키 확인, 카카오 로그인 활성화
     - 카카오 로그인 > OpenID Connect 켜기
     - 보안 > 클라이언트 시크릿 생성·활성화
     - Redirect URI에 Supabase 콜백 `https://<ref>.supabase.co/auth/v1/callback` 등록
     - 동의 항목은 아무것도 켜지 않음 (닉네임·이메일 포함)
     - 연결 끊기(탈퇴)에 쓰는 JS SDK 도메인에 `https://gagufit.com` 등록
     - Supabase > Providers > 기본 Kakao는 끄고, 새 제공자(Custom OIDC) 추가
       - 식별자 `custom:kakao`, Issuer `https://kauth.kakao.com`, Client ID는 REST API 키, Secret은 클라이언트 시크릿
       - Scopes `openid`만, 이메일 없는 사용자 허용 켜기
       - 기본 Kakao 제공자는 이메일·닉네임·사진을 늘 요청해서 쓰지 않음 (동의 항목이 없으면 KOE205)
   - 구글 (console.cloud.google.com)
     - OAuth 동의 화면 구성, scope는 `openid`만
     - 사용자 인증 정보 > OAuth 클라이언트 ID(웹) 생성, 승인된 리디렉션 URI에 Supabase 콜백 등록
     - Supabase > Providers > 기본 Google은 끄고, 새 제공자(Custom OIDC) 추가
       - 식별자 `custom:google`, Issuer `https://accounts.google.com`, Client ID·Secret 입력
       - Scopes `openid`만, 이메일 없는 사용자 허용 켜기
       - 기본 Google 제공자는 이메일·이름·사진을 늘 요청해서 쓰지 않음
   - 로컬 - 쓰려는 사람만 `supabase/.env`에 `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` 설정
     - `supabase start` 뒤 `node supabase/oidc-providers.mjs` (`db reset` 뒤 다시)
     - 카카오·구글 콘솔 Redirect URI에 로컬 Supabase 콜백 `http://127.0.0.1:55321/auth/v1/callback`도 등록
   - 개인정보처리방침의 "식별자만 저장" 문구와 맞춰 둔 설정
6. Vercel 프로젝트 연결 - 직접
   - GitHub 저장소 import
   - Root Directory `apps/web`
   - Framework Next.js, Install·Build 명령은 기본값 (루트 밖 소스 포함 옵션 켜진 상태 유지)
   - pnpm 버전 확인 - Vercel은 lockfile 버전으로 pnpm 주 버전을 고르는 것으로 알려짐, `packageManager`의 정확한 버전은 `ENABLE_EXPERIMENTAL_COREPACK=1`일 때 따르는 것으로 알려짐
   - 첫 빌드 로그에서 pnpm 11이 쓰였는지 확인, 아니면 환경변수 표의 `ENABLE_EXPERIMENTAL_COREPACK` 추가 (pnpm 11 설정이 무시될 수 있음)
   - Node.js Version은 `engines`(>=26)에 맞는 값이 선택 가능한지 확인
7. 함수 리전 서울 - 직접
   - Settings > Functions > Function Region `Seoul, South Korea (icn1)`
   - `vercel.json` 추가 없이 대시보드로만 지정
8. main 외 브랜치·문서만 바뀐 커밋은 빌드 생략 - 직접
   - Settings > Git > Ignored Build Step > Custom
   - `[ "$VERCEL_GIT_COMMIT_REF" != "main" ] || git diff --quiet HEAD^ HEAD -- ':/' ':/!*.md' ':/!.claude' ':/!docs'`
   - 종료 코드 0이면 빌드 생략, `:/`는 Root Directory와 상관없이 저장소 루트 기준
   - main 외 브랜치는 항상 생략 - Preview 배포 없음, 필요하면 대시보드에서 수동 배포
   - 이유 - 배포마다 함수가 쌓여 Hobby Functions Storage 10GB 한도를 채움 (`docs/perf/function-bundle.md`)
   - Settings > Environment Variables의 "Automatically Expose System Environment Variables" 켜짐 확인 (`VERCEL_GIT_COMMIT_REF` 필요)
   - 적용 여부 미확인 - 써 보고 결과를 여기에 기록 예정
9. 환경변수 - 직접
   - Settings > Environment Variables, Production에 입력
   - `NEXT_PUBLIC_*`는 빌드 때 박힘 - 값 변경 시 재배포
10. Google 애널리틱스 - 직접
    - analytics.google.com에서 계정 → 속성 생성, 시간대 대한민국, 통화 KRW
    - 데이터 스트림 > 웹, URL `https://gagufit.com`
    - 향상된 측정 켜기, 페이지 조회수의 "브라우저 기록 이벤트 기반 페이지 변경"이 켜진 상태 확인
    - 측정 ID `G-...` 복사 → 환경변수 `NEXT_PUBLIC_GA_ID`
    - 관리 > 데이터 수집에서 Google 신호 끄기, 데이터 보관 14개월로 설정
    - 관리 > 이벤트에서 `coupang_click`을 주요 이벤트로 지정, 첫 클릭이 수집된 뒤 목록에 나타남
    - 개인정보처리방침(6·8번)과 맞추기 위한 설정
11. 도메인 - 직접
    - Settings > Domains에 `gagufit.com`과 `www.gagufit.com` 추가
    - `www.gagufit.com`은 `gagufit.com`으로 리다이렉트 설정
    - 등록기관 DNS에 Vercel이 안내하는 레코드 입력 (apex A, `www` CNAME)
12. 배포 후 확인
    - `https://gagufit.com` 접속, `www`는 apex로 이동, `/privacy` `/terms` 열림
    - 방 만들기 → 새로고침 후 자동 저장 유지, `/rooms` 목록 표시
    - Supabase 대시보드 Authentication > Users에 익명 사용자 생성
    - Database > Cron Jobs에 `delete-stale-anonymous-users` 등록
    - GA 실시간 보고서에 방문 표시

## 환경변수

| 이름                                   | 값 출처                                              | 비고                                                                                        |
| -------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase > Project Settings > API > Project URL      | 로컬은 `supabase status`                                                                    |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase > Project Settings > API Keys > Publishable | secret·service_role 키는 넣지 않음                                                          |
| `ENABLE_EXPERIMENTAL_COREPACK`         | 값 `1`, Vercel 환경변수                              | 선택, pnpm 버전이 안 맞을 때만                                                              |
| `NEXT_PUBLIC_SITE_URL`                 | `https://gagufit.com`                                | 선택, 기본값 같음                                                                           |
| `NEXT_PUBLIC_GA_ID`                    | GA > 데이터 스트림 > 측정 ID `G-...`                 | Production에만, 미리보기·로컬은 비움, 등록 후 재배포                                        |
| `NEXT_PUBLIC_KAKAO_JS_KEY`             | 카카오 개발자 > 앱 > 플랫폼 키 > JavaScript 키       | 선택, 없으면 카카오톡 공유 버튼 숨김, 탈퇴 시 연결 끊기 보조, SDK 도메인에 사이트 주소 등록 |

## Vercel 없이 실행

```bash
pnpm install --frozen-lockfile
pnpm --filter @gagufit/web build
pnpm --filter @gagufit/web start   # PORT=3000 기본, 환경변수는 build 전에 설정
```

- Node 서버로 동작, Vercel 전용 기능 없음 (`vercel.json`·Edge 런타임·`@vercel/*` 미사용)
- 이전 시 DB는 Supabase 그대로, 웹만 옮기면 됨

## 정리 작업

- 로그인(소셜) 계정은 자동 삭제 대상이 아님 - 연결하면 `is_anonymous`가 false가 돼 정리에서 빠짐, 운영 연결 후 한 번 확인
- 익명 계정은 마지막 활동 90일 후 매일 03:00 KST에 삭제 (방 포함)
- 활동 기준은 세션 갱신 시각과 마지막 로그인 중 최근 값
