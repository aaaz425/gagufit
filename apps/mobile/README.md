# mobile

Expo WebView 래퍼 예정 - 웹 완성 후 시작

- 웹 편집기를 WebView로 표시
- 쿠팡 링크는 외부 브라우저로 열기 - 제휴 추적 유지
- 로그인 - 카카오·구글은 네이티브 SDK로 ID 토큰을 받아 `signInWithIdToken`(제공자 이름은 `@gagufit/api`의 Supabase 이름 - `custom:kakao`, `custom:google`)
  - 웹은 OAuth 리다이렉트, 앱은 네이티브 SDK - 구글은 WebView OAuth를 막아서 네이티브 필수
  - 아직 구현 안 함, 웹과 같이 로그인 전 방 넘기기 토큰을 보관하고 로그인 뒤 가져오는 흐름으로 맞출 것
- `@gagufit/core`, `@gagufit/data`, `@gagufit/api` 공유
