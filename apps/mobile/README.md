# mobile

Expo WebView 래퍼 예정 - 웹 완성 후 시작

- 웹 편집기를 WebView로 표시
- 쿠팡 링크는 외부 브라우저로 열기 - 제휴 추적 유지
- 로그인 - 카카오·구글은 네이티브 SDK로 ID 토큰을 받아 `signInWithIdToken`(`@gagufit/api`의 `AuthProvider` 이름 그대로)
  - 웹은 OAuth 리다이렉트, 앱은 네이티브 SDK - 구글은 WebView OAuth를 막아서 네이티브 필수
  - 아직 구현 안 함, 웹 로그인과 같은 계정 연결 흐름(`linkIdentity`)을 쓰도록 맞출 것
- `@gagufit/core`, `@gagufit/data`, `@gagufit/api` 공유
