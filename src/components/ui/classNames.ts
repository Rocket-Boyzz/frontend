/** 조건부 클래스를 공백으로 이어 붙인다. 같은 속성의 유틸리티 충돌은 해결하지 않는다. */
export function cx(...classNames: Array<string | false | null | undefined>): string {
  return classNames.filter(Boolean).join(' ');
}

/**
 * 키보드 포커스 표시. Figma에 포커스 변형이 없어 action/primary 색 2px 외곽선으로 보완했다.
 * 흰 배경 대비 4.64:1로 비텍스트 대비 기준(3:1)을 넘는다.
 */
export const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * 누름 효과(ROC-277, Figma에 없는 시각 변화). 누르는 동안 96%로 살짝 작아지고 놓으면 돌아온다.
 * 비활성(:disabled, aria-disabled="true")에는 걸지 않는다. <a>에는 :enabled가 없어 not-disabled를 쓴다(링크는 :disabled에 걸리지 않아 항상 통과한다).
 * 동작 줄이기 설정(prefers-reduced-motion: reduce)이면 모양은 그대로 두고 바뀌지 않는다(motion-safe).
 * 전환은 크기(scale)와 hover 배경색만 150ms로 맞춘다. 직접 만든 <button>에는 주요 행동 버튼에만 같은 규칙으로 붙인다(PRESS_CLASS를 쓴다).
 */
export const PRESS_CLASS =
  'transition-[scale,background-color] duration-150 ease-out motion-safe:not-disabled:not-aria-disabled:active:scale-[0.96]';

/**
 * 상품 사진의 1px 안쪽 외곽선(ROC-277, Figma에 없는 시각 변화). 색은 @theme의 --color-image-edge(검정 10%)다.
 * 흰 바탕 위 밝은 사진의 가장자리를 구분하고, 안쪽에 그려서 크기·배치를 바꾸지 않는다.
 * 둥근 틀 안의 사진이면 rounded-[inherit]를 함께 붙여 모서리를 따라가게 한다(ProductImage, ProductImageField).
 * 상품 사진에만 쓴다. 로고·일러스트·배너 배경에는 쓰지 않는다.
 */
export const PRODUCT_PHOTO_EDGE_CLASS = 'outline outline-1 -outline-offset-1 outline-image-edge';

/**
 * 그림자로만 경계가 보이는 패널(모달·토스트 상자)의 고대비 모드용 경계(ROC-277). 평소에는 보이지 않는 1px 투명 외곽선이다.
 * 고대비(forced-colors) 모드는 그림자·배경색을 없애는데 외곽선은 시스템 색으로 남겨 패널 경계가 사라지지 않게 한다.
 * border-transparent 대신 outline을 쓰는 이유: border는 안쪽을 1px씩 밀어 Figma 치수와 달라지고, outline은 배치에 영향이 없다.
 */
export const PANEL_EDGE_CLASS = 'outline outline-1 outline-transparent';

/**
 * 아이콘만 있는 버튼(닫기·뒤로·검색 등)의 모양. 눌리는 영역은 아이콘 크기 + 8px(둘레 4px씩)이다. 24px 아이콘이면 32×32, 20px 아이콘이면 28×28.
 * 같은 크기의 음수 바깥 여백(-m-1)을 줘서 배치에 쓰는 자리는 아이콘 크기 그대로 둔다.
 * hover 규칙 2(흰 바탕 조작 요소 → bg/sunken). 아이콘 색은 쓰는 쪽이 text-* 클래스로 정한다.
 */
export const ICON_BUTTON_CLASS = cx('-m-1 flex shrink-0 rounded-xs p-1 hover:bg-sunk', FOCUS_RING);

/**
 * 헤더 위쪽 줄의 글자 버튼·링크(마이페이지, 로그아웃). Figma Header/Consumer·Business·Admin의 util 줄(Body/Small, text/sub).
 * hover 규칙 4(글자 링크는 글자색을 한 단계 진하게).
 */
export const HEADER_UTIL_LINK_CLASS = cx(
  'rounded-xs text-body-sm text-sub hover:text-fg',
  FOCUS_RING,
);

/**
 * 데스크톱 헤더 메뉴 항목(Figma Nav Item 30:101). 소비자·기업·운영자 헤더가 같이 쓴다.
 * 현재 메뉴는 포인트 밑줄 3px(Nav Item 30:97). 다른 메뉴는 밑줄이 없어 Figma처럼 높이가 3px 작다.
 */
export const NAV_ITEM_CLASS = cx(
  'block py-2 text-nav whitespace-nowrap text-sub hover:text-fg',
  'aria-[current=page]:border-b-3 aria-[current=page]:border-point aria-[current=page]:text-fg',
  FOCUS_RING,
);

/**
 * 문장 속·바닥글의 밑줄 글자 링크(이용약관, 개인정보 처리방침). Figma는 text/secondary 색에 밑줄, 굵기 Regular(208:3113, 620:3667).
 * 글자 크기·색 변형은 놓이는 문장의 것을 따른다(굵기를 바꾸지 않는다). hover 규칙 4(글자색을 한 단계 진하게).
 */
export const TEXT_LINK_CLASS = cx('rounded-xs text-fg2 underline hover:text-fg', FOCUS_RING);
