import { useId } from 'react';
import { formatPrice } from '../../components/shop/formatPrice';
import { cx } from '../../components/ui/classNames';
import { formatCount, formatRate, formatSignedPercent, perUnitPrefix } from './dashboardFormat';
import type { PriceSurvey, ProductMetrics } from './dashboardTypes';

/*
 * SCR-023 가격 평가 분포(FR-039, ROC-201, Figma 125:2478 · 모바일 125:2532). 값은 응답 proposed.priceSurvey(backend ROC-317, 공통 ADR-076 제안)다.
 * 소비자가 주문한 이 테스트 상품의 가격을 비싸다·적절하다·싸다로 평가한 결과를 누적 막대 한 줄과 글자로 보인다.
 *
 * - 응답 1건은 주문 품목 1개의 평가라 같은 소비자가 두 번 평가할 수 있다. 그래서 단위는 Figma의 "명"이 아니라 "건"이다.
 * - 비율은 서버 값(0~1)을 ×100 소수 첫째 자리로만 보인다(공통 ADR-040). 막대 길이만 건수 비율로 나눈다.
 * - 응답이 0건이면 안내만 보인다(머리줄의 응답 수는 남기고, 판단 기준을 말하는 설명 문장은 뺀다. 사용자 결정 2026-11-13). 0건과 소표본은 둘 다 smallSample true라 responses로 가른다.
 * - 0 < 응답 < 30건이면 비율을 보이고 응답 수 옆에 "표본 적음"을 붙인다. 기준은 고유 조회자(대시보드 소표본)와 따로 서버가 정한 smallSample이다.
 * - Figma의 "구매자의 73%"(응답률)와 "같은 카테고리 테스트 상품 평균 …"(카테고리 비교)는 서버가 값을 내지 않아 그리지 않는다.
 *   "가상 구매 직후"도 쓰지 않는다: 평가는 배송 완료 주문 카드에서 받는다(프론트 ADR 2026-11-12-price-rating-in-order-card).
 * - 로딩·오류는 지표 한 번의 조회가 대시보드 전체를 채우므로 대시보드의 처리를 따른다(DemandDashboard).
 */

/** 안내 문구의 판단 기준. 서버가 smallSample을 정하는 기준(rocket.dashboard.small-sample-price-ratings, 기본 30)과 같은 제안값이다. */
const PRICE_SURVEY_MIN_RESPONSES = 30;

export const PRICE_SURVEY_EMPTY = '아직 가격 평가 응답이 없습니다.';

const PANEL_CLASS =
  'flex flex-col gap-3 rounded-md border border-line bg-surface px-3.5 py-4 xl:p-5';

type AnswerKey = 'expensive' | 'fair' | 'cheap';

interface AnswerDef {
  key: AnswerKey;
  label: string;
  /** Figma apricot/400 · primary · indigo/200과 같은 값의 차트 색 */
  fillClass: string;
}

/** 왼쪽부터 비싸다 → 적절하다 → 싸다(Figma 125:2483). */
const ANSWERS: readonly AnswerDef[] = [
  { key: 'expensive', label: '비싸다', fillClass: 'bg-chart-highlight' },
  { key: 'fair', label: '적절하다', fillClass: 'bg-chart-main' },
  { key: 'cheap', label: '싸다', fillClass: 'bg-chart-range' },
];

function countOf(survey: PriceSurvey, key: AnswerKey): number {
  return survey[`${key}Count`];
}

function rateOf(survey: PriceSurvey, key: AnswerKey): number | null {
  return survey[`${key}Rate`];
}

interface PriceSurveyPanelProps {
  metrics: ProductMetrics;
  /** 테스트 상품의 판매가(원). 상품 목록의 price다(설명 문장에 쓴다). */
  testPrice: number;
}

export function PriceSurveyPanel({ metrics, testPrice }: PriceSurveyPanelProps) {
  const titleId = useId();
  const survey = metrics.proposed?.priceSurvey;
  // 서버는 늘 객체를 주지만 모양이 틀린 응답은 파서가 이 블록을 비운다. 값이 없으면 패널을 그리지 않는다.
  if (!survey) return null;

  const isEmpty = survey.responses === 0;
  const isSmall = !isEmpty && survey.smallSample;

  return (
    <section aria-labelledby={titleId} className={PANEL_CLASS}>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3 id={titleId} className="text-panel text-fg">
          가격 평가 분포
        </h3>
        <p className="text-caption text-cap">
          응답 {formatCount(survey.responses, '건')}
          {isSmall && ' · 표본 적음'}
        </p>
      </div>
      {isEmpty ? (
        <p data-testid="price-survey-empty" className="text-caption text-cap">
          {PRICE_SURVEY_EMPTY}
        </p>
      ) : (
        <>
          <p className="text-caption text-sub">
            구매자가 남긴 테스트 가격 {formatPrice(testPrice)}에 대한 응답(선택)입니다. 응답{' '}
            {PRICE_SURVEY_MIN_RESPONSES}건 이상부터 판단에 쓰며, 적정가를 정하지 않습니다.
          </p>
          <AnswerBar survey={survey} />
          <AnswerList survey={survey} />
          <PriceReference metrics={metrics} />
        </>
      )}
    </section>
  );
}

/** 누적 막대(Figma 125:2483, 높이 28·모서리 6). 칸 길이는 건수 비율이고, 값은 아래 목록에 글자로 있어 막대는 장식이다. */
function AnswerBar({ survey }: { survey: PriceSurvey }) {
  return (
    <div
      aria-hidden="true"
      data-testid="price-survey-bar"
      className="flex h-7 shrink-0 overflow-hidden rounded-sm"
    >
      {ANSWERS.map(({ key, fillClass }) => (
        <span
          key={key}
          data-testid={`price-survey-${key}`}
          className={cx('block h-full min-w-0', fillClass)}
          style={{ flexGrow: countOf(survey, key), flexBasis: 0 }}
        />
      ))}
    </div>
  );
}

/** 세 답의 비율과 건수(Figma 125:2487). 데스크톱은 한 줄 양끝 정렬이고 좁으면 줄바꿈한다(모바일 125:2541). */
function AnswerList({ survey }: { survey: PriceSurvey }) {
  return (
    <ul
      role="list"
      aria-label="가격 평가 응답 수와 비율"
      className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5"
    >
      {ANSWERS.map(({ key, label, fillClass }) => (
        <li key={key} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cx('size-2.5 shrink-0 rounded-hair', fillClass)} />
          <span className="text-body-sm-strong whitespace-nowrap text-fg">
            {label} {formatRate(rateOf(survey, key))}
          </span>
          {/* flex 칸 사이의 공백 글자는 화면에 그려지지 않는다. 화면 읽기 프로그램이 "28.8%15건"으로 붙여 읽지 않게 둔다. */}{' '}
          <span className="text-caption whitespace-nowrap text-cap">
            {formatCount(countOf(survey, key), '건')}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * 카테고리 기준가와 예정 판매가 줄(Figma 125:2502). 값은 이미 있는 proposed.pricePosition이고 모두 100g(ml)당 원이다.
 * Figma의 같은 상자 첫 줄(카테고리 테스트 상품 평균 분포)은 서버가 비교 값을 내지 않아 뺐다. pricePosition이 없으면 상자도 없다.
 */
function PriceReference({ metrics }: { metrics: ProductMetrics }) {
  const price = metrics.proposed?.pricePosition;
  if (!price) return null;
  const unit = perUnitPrefix(price.amountUnit);
  return (
    <div className="flex flex-col gap-1 rounded-sm bg-sunk px-3 py-2.5 text-caption text-fg2">
      <p className="break-keep">
        카테고리 기준가 {unit}
        {formatPrice(price.medianPrice)} · 예정 판매가 {unit}
        {formatPrice(price.unitPrice)} ({formatSignedPercent(price.diffRate)})
      </p>
    </div>
  );
}
