import { ROUTES } from '../../routes/paths';

/*
 * 기업 온보딩(SCR-037, ROC-333)의 문구·예시 데이터. 화면의 수치와 문구는 모두 화면 소개용 예시이고 API를 부르지 않는다.
 * 글은 Figma 정식안(데스크톱 906:16158, 모바일 906:16857)에서 옮겼다. 데스크톱과 모바일의 문구가 다른 곳은 desktop·mobile로 나눠 둔다.
 */

/** 로그인·시작 버튼의 목적지. 가입은 로그인 화면의 링크로 이어진다(공통 ADR 제안). */
export const BIZ_ENTRY_PATH = ROUTES.bizLogin.path;
export const BIZ_ADMIN_PATH = ROUTES.bizAdmin.path;
export const CONSUMER_HOME_PATH = ROUTES.landing.path;

/** 같은 페이지 안 앵커의 id. 헤더 메뉴와 첫 화면 "리포트 구성 보기"가 가리킨다. */
export const SECTION_IDS = {
  service: 'biz-service',
  process: 'biz-process',
  report: 'biz-report',
  faq: 'biz-faq',
} as const;

export const ANCHOR_MENU = [
  { id: SECTION_IDS.service, label: '서비스' },
  { id: SECTION_IDS.process, label: '진행 방식' },
  { id: SECTION_IDS.report, label: '리포트' },
  { id: SECTION_IDS.faq, label: '자주 묻는 질문' },
] as const;

export const EXAMPLE_DATA_LABEL = '예시 데이터';

export const HERO_FACTS = ['생산 전 검증', '실제 쇼핑 행동', 'AI 인사이트'] as const;

export const PRINCIPLES = [
  { title: '생산 전에 검증', description: '시제품·재고 없이 상품 페이지만으로' },
  { title: '개인정보 없이', description: '연령대·성별 집계만 제공' },
  { title: '운영자 검토 후 진열', description: '금지 표현·정보 누락을 사전에 확인' },
] as const;

/** 방식 비교표. 모바일은 이 표 대신 요약 카드 셋을 쓴다(COMPARISON_SUMMARIES). */
export const COMPARISON_ROW_LABELS = [
  '측정하는 것',
  '생산·재고',
  '반응 수집 시점',
  '결과 정리',
] as const;

export const COMPARISON_COLUMNS = [
  { name: '설문조사', cells: ['응답 (말)', '필요 없음', '설문 배포·회수 후', '직접 집계'] },
  {
    name: '소량 출시 테스트',
    cells: ['실제 판매', '필요', '제작·유통 이후', '판매 데이터 직접 분석'],
  },
  {
    name: '내일의 장',
    cells: ['조회·담기·가상 구매 (행동)', '필요 없음', '진열 직후부터', '대시보드 + AI 인사이트'],
  },
] as const;

export const COMPARISON_SUMMARIES = [
  { name: '설문조사', measure: '응답(말)을 측정', detail: '생산 없이 · 직접 집계' },
  { name: '소량 출시 테스트', measure: '실제 판매를 측정', detail: '생산 필요 · 유통 이후 확인' },
  {
    name: '내일의 장',
    measure: '조회·담기·가상 구매(행동)를 측정',
    detail: '생산 없이 · 진열 직후부터 · AI 인사이트',
  },
] as const;

export const COMPARISON_NOTE =
  '일반적인 방식 비교이며, 항목별 결과는 상품과 진열 기간에 따라 달라요.';

export const PROCESS_STEPS = [
  {
    id: 'idea',
    step: 'STEP 01',
    title: '아이디어 입력',
    desktop: '아이디어와 예상 가격을 적으면 AI가 1차로 분석해요.',
    mobile: '아이디어를 적으면 AI가 1차로 시장과 가격을 분석해요.',
  },
  {
    id: 'draft',
    step: 'STEP 02',
    title: '상품 페이지 초안',
    desktop: 'AI 소개문·대표 이미지 초안을 확인하고 고쳐요.',
    mobile: '소개문과 대표 이미지 초안을 만들고 직접 고쳐요.',
  },
  {
    id: 'review',
    step: 'STEP 03',
    title: '운영자 검토 · 진열',
    desktop: '금지 표현과 필수 정보를 확인한 뒤 진열해요.',
    mobile: '금지 표현과 필수 정보를 확인한 뒤 진열해요.',
  },
  {
    id: 'report',
    step: 'STEP 04',
    title: '반응 리포트',
    desktop: '진열 직후부터 쌓이는 반응을 리포트로 받아요.',
    mobile: '대시보드와 AI 인사이트로 출시를 판단해요.',
  },
] as const;

export const REPORT_PARTS = [
  {
    title: '핵심 지표와 판정',
    mobileTitle: '핵심 지표와 판정',
    description: '조회율·가상 구매와 함께 출시 판단 근거를 요약해요.',
  },
  {
    title: '고객층별 반응',
    mobileTitle: '고객층별 반응',
    description: '연령대·성별로 나눠 어디서 반응이 큰지 보여 줘요.',
  },
  {
    title: '가격 반응',
    mobileTitle: '가격 반응',
    description: '소비자가 적정하다고 본 가격대를 알려 줘요.',
  },
  {
    title: 'AI 제안',
    mobileTitle: '근거가 붙은 AI 제안',
    description: '데이터 근거가 붙은 다음 행동을 제안해요.',
  },
] as const;

export const FAQS = [
  {
    question: '실제로 상품이 판매되나요?',
    answer:
      '아니요. 소비자는 가상으로 구매하고, 결제와 배송은 일어나지 않아요. 기업은 그 반응을 통계로 받아요.',
  },
  {
    question: '소비자 개인정보를 볼 수 있나요?',
    answer: '볼 수 없어요. 이름·연락처는 받지 않고 연령대·성별로 묶은 집계만 제공해요.',
  },
  {
    question: '진열 요청이 반려되면 어떻게 하나요?',
    answer: '반려 사유를 확인하고 상품 정보를 고쳐 다시 요청하면 돼요.',
  },
  {
    question: '표본이 적을 때도 판정을 받나요?',
    answer: '반응이 충분히 쌓이기 전에는 판정을 미루고, 그 사실을 함께 알려 드려요.',
  },
] as const;

/** 연령대·성별 상세 조회율 예시. level은 칸 색 단계(1 연함 → 4 진함). */
export type HeatLevel = 1 | 2 | 3 | 4;

export interface HeatCellData {
  level: HeatLevel;
  rate: string;
  n: string;
}

export interface HeatRowData {
  age: string;
  cells: readonly [HeatCellData, HeatCellData];
}

export const HEAT_ROWS: readonly HeatRowData[] = [
  {
    age: '20대',
    cells: [
      { level: 2, rate: '18.2%', n: 'n=212' },
      { level: 3, rate: '26.9%', n: 'n=240' },
    ],
  },
  {
    age: '30대',
    cells: [
      { level: 4, rate: '34.2%', n: 'n=318' },
      { level: 2, rate: '22.4%', n: 'n=205' },
    ],
  },
  {
    age: '40대',
    cells: [
      { level: 1, rate: '15.1%', n: 'n=150' },
      { level: 2, rate: '17.8%', n: 'n=162' },
    ],
  },
];

export const HEAT_COLUMNS = ['남성', '여성'] as const;

/** 주별 가상 구매 추이 막대 높이(px). 마지막 막대만 강조색이다. */
export const WEEKLY_BAR_HEIGHTS = [24, 35, 29, 45, 42, 55, 50, 72] as const;

export const LIVE_MESSAGES = [
  '방금 가상 구매 1건 · 30대 남성',
  '방금 장바구니 담기 · 20대 여성',
  '방금 상세 조회 · 40대 남성',
  '방금 가상 구매 1건 · 30대 여성',
] as const;

export const PRICE_SPLIT = [
  { label: '비싸요', percent: 26 },
  { label: '적당해요', percent: 58 },
  { label: '싸요', percent: 16 },
] as const;
