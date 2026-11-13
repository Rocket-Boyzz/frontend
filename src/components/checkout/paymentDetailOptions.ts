/*
 * SCR-009 결제 수단 상세(간편결제 앱·무통장 입금 은행)의 고정 값. Figma 섹션 831:5608.
 * 화면은 PaymentDetailPickers.tsx, 고른 값이 payLabel이 되는 규칙은 CheckoutModal.tsx에 있다.
 */

export type EasyPayAppId = 'naver' | 'kakao' | 'toss';

export interface EasyPayApp {
  id: EasyPayAppId;
  /** 칸 첫 줄에 글자로 보이는 워드마크. 실제 로고 파일은 쓰지 않는다. */
  wordmark: string;
  /** 결제 수단 이름(payLabel)으로 넘기는 앱 이름. */
  name: string;
  /** 브랜드 색 바탕과 글자색(@theme의 naver·kakao·kakao-ink·toss, 흰 글자는 text/on-ink). */
  tileClassName: string;
}

/** 간편결제 앱 3종(831:5690·831:5693·831:5696). 순서·바탕색·글자색은 Figma 값이다. */
export const EASY_PAY_APPS: readonly EasyPayApp[] = [
  { id: 'naver', wordmark: 'N pay', name: '네이버페이', tileClassName: 'bg-naver text-on-ink' },
  {
    id: 'kakao',
    wordmark: 'kakao pay',
    name: '카카오페이',
    tileClassName: 'bg-kakao text-kakao-ink',
  },
  { id: 'toss', wordmark: 'toss pay', name: '토스페이', tileClassName: 'bg-toss text-on-ink' },
];

export type BankId = 'dawn' | 'sunset' | 'bite';

export interface Bank {
  id: BankId;
  /** 은행 이름. 입금 계좌 줄과 payLabel('{은행} 무통장 입금')에 쓴다. */
  name: string;
}

/** 가상 은행 3곳(831:5897·831:5900·831:5903). 가상 카드 이름(새벽·노을·한입)과 짝이다. */
export const BANKS: readonly Bank[] = [
  { id: 'dawn', name: '새벽은행' },
  { id: 'sunset', name: '노을은행' },
  { id: 'bite', name: '한입은행' },
];

/** 실제 계좌가 아닌 가상 입금 계좌. 은행마다 같은 번호를 쓴다(Figma 831:6026). */
export const VIRTUAL_ACCOUNT_NUMBER = '1004-2580-0815';
export const ACCOUNT_HOLDER = '내일의장(가상)';
export const DEPOSIT_CONFIRM_TEXT = '결제하기를 누르면 바로 입금된 것으로 처리돼요';
