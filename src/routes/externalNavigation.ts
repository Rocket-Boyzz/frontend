/**
 * 다른 사이트(소셜 제공자 인가 화면)로 이동한다. 앱 라우터 밖으로 나가는 이동이라 window.location을 쓴다.
 * jsdom은 페이지 이동을 구현하지 않으므로 테스트에서는 이 모듈을 바꿔 끼운다.
 */
export function navigateToExternalUrl(url: string): void {
  window.location.assign(url);
}
