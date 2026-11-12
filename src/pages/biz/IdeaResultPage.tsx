import { useId } from 'react';
import { Button, Icon, Notice } from '../../components/ui';
import { useBasisExpansion } from './basisExpansion';
import { CreateFlowHeader } from './CreateFlowHeader';
import { type CreateRoute, IDEA_ROUTE_STEPS } from './createFlow';
import { IdeaMetricsTable } from './IdeaMetricsTable';
import { IdeaNaverSection } from './IdeaNaverSection';
import { IdeaPriceSection } from './IdeaPriceSection';
import { OverallInterpretation, StrengthsWeaknessesActions } from './IdeaInterpretation';
import type { IdeaAnalysisResult, IdeaTrend } from './ideaAnalysisTypes';
import { categoryPathText, leafCategoryName, periodSummary, priceView } from './ideaAnalysisView';

const SCREEN_ID = 'SCR-018';
const RESULT_STEP_INDEX = 1;

/** AI 해석 문장이 검사를 통과하지 못해 서버 문장 틀로 채웠을 때(Figma 486:4428 Notice). */
const TEMPLATE_NOTICE =
  'AI 해석 문장이 검사를 통과하지 못해 정해진 문장으로 보여 드려요. 수치와 근거는 같은 자료예요.';
/** 조회된 요소가 하나도 없어 AI를 부르지 않고 고정 문장으로 끝났을 때. Figma에 없는 상태다. */
const NO_VALUE_NOTICE =
  '조회된 요소가 없어 AI 해석 없이 정해진 문장으로 보여 드려요. 값이 없거나 조회하지 못한 요소는 수치를 만들지 않았어요.';
/** 요소를 찾지 못해 네이버를 조회하지 않았을 때(trend 없음). Figma에 없는 상태다. */
const NO_TREND_NOTICE =
  '한 줄 소개에서 조회할 요소를 찾지 못해 외부 관심도(네이버 쇼핑인사이트)를 조회하지 않았어요. 분류와 가격 참고는 아래에서 확인할 수 있어요.';

export interface IdeaResultPageProps {
  result: IdeaAnalysisResult;
  onRouteChange?: (route: CreateRoute) => void;
  /** "← 입력 수정": SCR-017로 돌아간다(입력 유지). */
  onEditInput: () => void;
  /** "이 정보로 상품 페이지 만들기": SCR-019로 간다(분류·키워드를 채움). */
  onContinue: () => void;
}

function hasOkElement(trend: IdeaTrend): boolean {
  return trend.cards.some((card) => card.groupScope === 'elements' && card.status === 'ok');
}

/** 이 결과를 읽을 때: 서버가 준 한계 문장과 출처. 접어 두고 눌러 연다. */
function ReadingNote({ trend }: { trend: IdeaTrend | undefined }) {
  // 보여 줄 한계·출처가 trend에만 있다. 조회하지 않았으면 빈 펼침 영역을 만들지 않는다.
  if (!trend) return null;
  return (
    <details className="group rounded-md border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-md px-5 py-4 text-panel text-fg [&::-webkit-details-marker]:hidden">
        {/* 펼치면 90도 돌아간다. 동작 줄이기 설정이면 돌아가는 움직임 없이 바로 바뀐다. */}
        <Icon
          name="disclosure"
          size={10}
          className="text-fg transition-transform group-open:rotate-90 motion-reduce:transition-none"
        />
        이 결과를 읽을 때
      </summary>
      <div className="flex flex-col gap-2 px-5 pb-5">
        <ul className="flex list-disc flex-col gap-1 pl-4">
          {trend.limits.map((limit) => (
            <li key={limit} className="text-body-sm text-sub">
              {limit}
            </li>
          ))}
        </ul>
        <p className="text-caption text-cap">출처: {trend.source.join(' · ')}</p>
      </div>
    </details>
  );
}

/**
 * SCR-018 아이디어 사전 분석 결과. Figma 172:3147 기본 · 172:3362 일부 결과 없음 · 486:4428 템플릿 문장 ·
 * 486:4944 가격 표본 부족 · 172:3535 모바일 390(2026-11-05 새 시안, ROC-197).
 * 위에서부터: 종합 해석 → 강점·약점·해 볼 것 → 요소별 지표 → 네이버 쇼핑인사이트 조회 결과 → 카테고리 가격 참고 → 읽을 때 → 다음 단계.
 * 참고 가격은 최종 가격이 아니고, 트렌드는 상대 클릭 지수다(판매량·구매자 비율 아님, ADR-017). 키워드 결과를 하나의 점수로 합치지 않는다.
 * 로딩·실패는 이 화면 앞(SCR-017 분석 중·오류 안내)에서 보이고, 이 화면은 완료된 결과를 그린다.
 */
export function IdeaResultPage({
  result,
  onRouteChange,
  onEditInput,
  onContinue,
}: IdeaResultPageProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const nextHeadingId = `${baseId}-next`;
  const { trend } = result;
  // 종합 해석 머리의 일괄 버튼이 종합 해석·강점·약점·해 볼 것의 출처를 함께 펴고 접는다(ROC-320).
  const basisExpansion = useBasisExpansion(trend);
  const leafName = leafCategoryName(result);
  const price = priceView(result.priceStats, leafName);
  let interpretationNotice: string | undefined;
  if (trend?.textSource === 'template') {
    interpretationNotice = hasOkElement(trend) ? TEMPLATE_NOTICE : NO_VALUE_NOTICE;
  }

  return (
    <main
      data-screen-id={SCREEN_ID}
      className="mx-auto flex w-full max-w-360 flex-col gap-3.5 px-4 pt-4 pb-6 xl:gap-5 xl:px-36 xl:pt-8 xl:pb-12"
    >
      {/* 모바일(172:3535)은 상단 링크·도우미 제목·탭·단계 없이 결과 제목부터 시작한다. */}
      <CreateFlowHeader
        route="idea"
        onRouteChange={onRouteChange}
        steps={IDEA_ROUTE_STEPS}
        currentStepIndex={RESULT_STEP_INDEX}
      />

      <section aria-labelledby={titleId} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1 xl:flex-row xl:items-center xl:justify-between xl:gap-3">
          <div className="flex flex-col gap-1">
            <p className="text-body-sm text-sub">1차 분석 결과 · 외부 관심도</p>
            <h2 id={titleId} className="text-h1 text-fg">
              {result.oneLiner}
            </h2>
          </div>
          {result.traceId && <p className="text-caption text-cap">실행 ID {result.traceId}</p>}
        </div>
        <p className="flex flex-wrap gap-x-4.5 gap-y-1.5 text-body-sm text-fg2">
          <span>{categoryPathText(result.category.path)}</span>
          {trend && <span>{periodSummary(trend.period)}</span>}
        </p>
      </section>

      {interpretationNotice && <Notice>{interpretationNotice}</Notice>}

      {trend ? (
        <>
          <OverallInterpretation trend={trend} expansion={basisExpansion} />
          <StrengthsWeaknessesActions trend={trend} expansion={basisExpansion} />
          <IdeaMetricsTable trend={trend} productName={leafName} />
          <IdeaNaverSection trend={trend} elements={result.elements} />
        </>
      ) : (
        <Notice>{NO_TREND_NOTICE}</Notice>
      )}

      <IdeaPriceSection view={price} />
      <ReadingNote trend={trend} />

      <section
        aria-labelledby={nextHeadingId}
        className="flex flex-col gap-2.5 rounded-md border border-line bg-surface p-5"
      >
        <h2 id={nextHeadingId} className="text-panel text-fg">
          다음 단계를 선택해 주세요
        </h2>
        <p className="text-body-sm text-sub">
          한 줄 소개를 고쳐 다시 분석하거나, 이 정보로 상품 페이지를 만들 수 있어요.
        </p>
        <div className="flex flex-col items-start gap-2 xl:flex-row">
          <Button onClick={onEditInput}>
            <span className="inline-flex items-center gap-1">
              <Icon name="back" size={16} />
              입력 수정
            </span>
          </Button>
          <Button variant="point" onClick={onContinue}>
            <span>
              이 정보로 상품 페이지 만들기<span aria-hidden="true"> →</span>
            </span>
          </Button>
        </div>
      </section>
    </main>
  );
}
