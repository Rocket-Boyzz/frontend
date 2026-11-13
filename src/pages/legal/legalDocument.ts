/**
 * 개인정보 처리방침(SCR-035)·이용약관(SCR-036) 문서 데이터의 모양.
 * 문구는 Figma 본문(🛒 Consumer, 섹션 618:3647)을 그대로 옮긴 것이고, 마크업과 섞이지 않게 별도 파일에 둔다.
 * 팀이 확정하지 않은 내용은 문구 안에 "[확인 필요]" 또는 "[확인 필요: 설명]"으로 남길 수 있고, 화면은 이를 강조해 보여 준다(ROC-311 이후 두 문서에는 남아 있지 않다).
 */

export interface LegalTableColumn {
  /** 데스크톱 표 머리글이자 모바일 카드 안의 항목 이름. 첫 열은 모바일에서 카드 제목이라 이름을 보이지 않는다. */
  label: string;
  /** 데스크톱 열 너비(px). 비우면 남는 너비를 채운다. */
  widthPx?: number;
}

export type LegalBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: readonly string[] }
  /** 표. 데스크톱은 표, 모바일(Figma 모바일 카드)은 행마다 카드로 그린다. */
  | { type: 'table'; columns: readonly LegalTableColumn[]; rows: readonly (readonly string[])[] }
  /** 강조 안내 상자(Notice). */
  | { type: 'note'; text: string };

export interface LegalSection {
  /** 목차에서 이동할 위치를 가리키는 id. 문서 안에서만 겹치지 않으면 된다. */
  id: string;
  title: string;
  blocks: readonly LegalBlock[];
}

export interface LegalDocument {
  screenId: string;
  title: string;
  /** 제목 아래 시행일 줄. */
  effectiveDate: string;
  /** 첫 조항 앞의 머리 문단. */
  intro: string;
  sections: readonly LegalSection[];
}
