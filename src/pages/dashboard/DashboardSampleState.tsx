import { Link } from 'react-router';
import { Button, buttonClassName, Notice } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { SAMPLE_DECISION_MIN_VIEWERS, SMALL_SAMPLE_MIN_VIEWERS } from './dashboardGroups';
import { formatCount } from './dashboardFormat';
import { formatCollectionSpan, isPartialPeriod, toSeoulDate } from './dashboardPeriods';
import type { ProductMetrics } from './dashboardTypes';

/*
 * SCR-023 표본·수집 상태(ROC-57, FR-038·BR-009). 수집 데이터 없음(Figma 122:2114)과 표본 부족·판정 보류(122:2433).
 * 판정 기준(30명 미만 보류·30~99명 표본 적음·100명 이상 판정)은 ADR-029 제안값이다.
 */

export interface NoCollectedDataProps {
  /** 진열 상태 문구("진열 중"·"진열 중단"). 대시보드 응답에 없어 상품 목록(BE-API §7)의 status에서 만든다. */
  statusLabel: string;
  /** 응답 collection.listedAt(ISO, UTC). 수집 시작일로 Asia/Seoul 날짜를 보인다. */
  listedAt: string;
  /** 응답 range(Asia/Seoul YYYY-MM-DD). 진열일 이후에 시작하면 고른 기간 기준 안내를 보인다(ROC-181). */
  range: { from: string; to: string };
  /** 기간 선택을 운영 기간 전체로 되돌린다. 고른 기간 반응 없음 안내의 "전체 기간 보기" 버튼이 부른다. */
  onShowAllPeriods: () => void;
}

/**
 * 수집 데이터 없음(Figma 122:2114 empty). 고른 기간의 core가 모두 0일 때 카드·추이·고객군 대신 그린다.
 * 흰 바탕·border/subtle·radius/md, 안쪽 48·40, 간격 12. 모바일 프레임이 없어 같은 값을 쓰고 글은 줄바꿈한다.
 * - 진열일부터(또는 더 이르게) 고른 기간: 진열 전이거나 아무도 상세를 열지 않았다. 진열 상태·수집 시작일과 상품·진열 요청 경로.
 * - 진열일 이후부터 고른 기간(ROC-181, Figma 399:4055): 앞선 기간에는 반응이 있을 수 있어 "고른 기간"이라고 밝히고,
 *   고른 기간 일수(formatCollectionSpan)와 운영 기간 전체로 되돌리는 버튼을 둔다.
 */
export function NoCollectedData({
  statusLabel,
  listedAt,
  range,
  onShowAllPeriods,
}: NoCollectedDataProps) {
  const isPartial = isPartialPeriod(listedAt, range);
  const collectionLine = isPartial
    ? formatCollectionSpan(listedAt, range)
    : `${statusLabel} · 수집 시작 ${toSeoulDate(listedAt)}`;
  return (
    <section className="flex flex-col items-center gap-3 rounded-md border border-line3 bg-surface px-10 py-12 text-center break-keep">
      <h3 className="text-h3 text-fg">
        {isPartial ? '고른 기간에 수집된 반응이 없습니다.' : '아직 수집된 반응이 없습니다.'}
      </h3>
      <p className="text-body text-sub">
        {collectionLine} · 조회자 {formatCount(0)}
      </p>
      <p className="text-body-sm text-cap">
        소비자가 장보기에서 상품을 보고 상세를 열면 지표가 쌓이기 시작해요. 조회자{' '}
        {SMALL_SAMPLE_MIN_VIEWERS}명부터 ‘표본 적음’으로 참고 판정, {SAMPLE_DECISION_MIN_VIEWERS}
        명부터 판정할 수 있어요.
      </p>
      {isPartial ? (
        <Button variant="default" onClick={onShowAllPeriods}>
          전체 기간 보기
        </Button>
      ) : (
        <Link to={ROUTES.bizAdmin.path} className={buttonClassName({ variant: 'default' })}>
          상품·진열 요청 보기
        </Link>
      )}
    </section>
  );
}

/**
 * 표본 부족·판정 보류 안내(Figma 122:2741 Notice Warn). 고른 기간의 고유 조회자가 30명 미만이면 결과는 참고만 하도록 알린다
 * (BR-009, ADR-016). AI 인사이트는 막지 않고 표본이 적다는 표시와 함께 만든다(2026-11-03 사용자 결정).
 */
export function SampleHeldNotice({ uniqueViewers }: { uniqueViewers: number }) {
  return (
    <Notice tone="warn">
      표본 보류 · 고른 기간의 고유 조회자 {formatCount(uniqueViewers)}({SMALL_SAMPLE_MIN_VIEWERS}명
      미만). 결과는 참고만 하고, AI 인사이트는 표본이 적다는 표시와 함께 만들어요.
    </Notice>
  );
}

/**
 * 수집 기준 캡션(FR-038, Figma 378:3893). 분석 조건(상품·기간 선택) 줄 바로 아래 8px에 Caption(text/caption)으로 둔다.
 * 진열일 부분은 끊기지 않게 묶어, 좁은 화면에서는 "… 가상 구매 ·" 뒤에서 줄이 바뀐다(Figma 모바일 378:3901의 줄바꿈과 같은 결과).
 */
export function CollectionBasisCaption({
  collection,
}: {
  collection: ProductMetrics['collection'];
}) {
  return (
    <p className="text-caption break-keep text-cap">
      수집 기준: {collection.basis} ·{' '}
      <span className="whitespace-nowrap">{toSeoulDate(collection.listedAt)} 진열부터 수집</span>
    </p>
  );
}
