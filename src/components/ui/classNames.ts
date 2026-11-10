/** 조건부 클래스를 공백으로 이어 붙인다. 같은 속성의 유틸리티 충돌은 해결하지 않는다. */
export function cx(...classNames: Array<string | false | null | undefined>): string {
  return classNames.filter(Boolean).join(' ');
}

/**
 * 키보드 포커스 표시. Figma에 포커스 변형이 없어 action/primary 색 2px 외곽선으로 보완했다.
 * 흰 배경 대비 4.47:1로 비텍스트 대비 기준(3:1)을 넘는다.
 */
export const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * 헤더 위쪽 줄의 글자 버튼·링크(마이페이지, 로그아웃). Figma Header/Consumer·Business·Admin의 util 줄(Body/Small, text/sub).
 * hover 규칙 4(글자 링크는 글자색을 한 단계 진하게).
 */
export const HEADER_UTIL_LINK_CLASS = cx(
  'rounded-xs text-body-sm text-sub hover:text-fg',
  FOCUS_RING,
);
