import { Link } from 'react-router';
import { buttonClassName, Notice } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { SAMPLE_DECISION_MIN_VIEWERS, SMALL_SAMPLE_MIN_VIEWERS } from './dashboardGroups';
import { formatCount } from './dashboardFormat';
import { toSeoulDate } from './dashboardPeriods';

/*
 * SCR-023 표본·수집 상태(ROC-57, FR-038·BR-009). 수집 데이터 없음(Figma 122:2114)과 표본 부족·판정 보류(122:2433).
 * 판정 기준(30명 미만 보류·30~99명 예비·100명 이상 판정)은 ADR-029 제안값이다.
 */

export interface NoCollectedDataProps {
  /** 진열 상태 문구("진열 중"·"진열 중단"). 대시보드 응답에 없어 상품 목록(BE-API §7)의 status에서 만든다. */
  statusLabel: string;
  /** 응답 collection.listedAt(ISO, UTC). 수집 시작일로 Asia/Seoul 날짜를 보인다. */
  listedAt: string;
}

/**
 * 수집 데이터 없음(Figma 122:2114 empty). 진열 전이거나 아무도 상세를 열지 않아 core가 모두 0일 때
 * 카드·추이·고객군 대신 그린다. 흰 바탕·border/subtle·radius/md, 안쪽 48·40, 간격 12.
 * 모바일 프레임이 없어 같은 값을 쓰고 글은 줄바꿈한다.
 */
export function NoCollectedData({ statusLabel, listedAt }: NoCollectedDataProps) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-md border border-line3 bg-surface px-10 py-12 text-center break-keep">
      <h3 className="text-h3 text-fg">아직 수집된 반응이 없습니다.</h3>
      <p className="text-body text-sub">
        {statusLabel} · 수집 시작 {toSeoulDate(listedAt)} · 조회자 {formatCount(0)}
      </p>
      <p className="text-body-sm text-cap">
        소비자가 장보기에서 상품을 보고 상세를 열면 지표가 쌓이기 시작해요. 조회자{' '}
        {SMALL_SAMPLE_MIN_VIEWERS}명부터 예비 판정, {SAMPLE_DECISION_MIN_VIEWERS}명부터 판정할 수
        있어요.
      </p>
      <Link to={ROUTES.bizAdmin.path} className={buttonClassName({ variant: 'default' })}>
        상품·진열 요청 보기
      </Link>
    </section>
  );
}

/**
 * 표본 부족·판정 보류 안내(Figma 122:2433 Notice Warn). 고유 조회자 30명 미만이면 수치는 보이되
 * 높음·낮음 판정과 AI 인사이트 생성을 멈춘다는 것을 알린다(BR-009, ADR-016).
 */
export function SampleHeldNotice({ uniqueViewers }: { uniqueViewers: number }) {
  return (
    <Notice tone="warn">
      표본 보류 · 고유 조회자 {formatCount(uniqueViewers)}({SMALL_SAMPLE_MIN_VIEWERS}명 미만).
      전환율·고객군·비교 지표는 표시하지만 ‘높음/낮음’ 판정과 AI 인사이트 생성은 멈춥니다.
    </Notice>
  );
}
