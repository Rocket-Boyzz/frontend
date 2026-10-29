/** 이 저장소가 읽는 VITE_ 환경변수. 값 안내는 .env.example에 있다. 브라우저에 노출되므로 비밀 값을 넣지 않는다. */
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DEV_AUTH_MOCK?: string;
  readonly VITE_OAUTH_KAKAO_CLIENT_ID?: string;
  readonly VITE_OAUTH_NAVER_CLIENT_ID?: string;
  readonly VITE_OAUTH_GOOGLE_CLIENT_ID?: string;
}
