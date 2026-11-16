import { type FormEvent, useId, useState } from 'react';
import { Button, Notice, TextField } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { AgentProgressStatus, AgentRow } from './AgentRow';
import { CategoryScopeNotice } from './CategoryScopeNotice';
import { CreateFlowHeader } from './CreateFlowHeader';
import { type CreateRoute, IDEA_ROUTE_STEPS } from './createFlow';
import { draftSavedText, ideaErrorMessage, ONE_LINER_REQUIRED_MESSAGE } from './ideaAnalysisText';
import {
  type AiJobError,
  type AnalysisAgentKey,
  type AnalysisAgentStatuses,
  IDEA_ANALYSIS_ERROR_CODES,
} from './ideaAnalysisTypes';

const SCREEN_ID = 'SCR-017';

/** 1차 분석에서 확인하는 것(Figma 171:2948). 가격 참고는 중앙값·25~75% 구간이다(공통 ADR-035). */
const AGENTS: ReadonlyArray<{ key: AnalysisAgentKey; name: string; description: string }> = [
  {
    key: 'category',
    name: '카테고리 분류',
    description: '네이버 쇼핑 식품 분류 안에서 소분류까지 고름',
  },
  {
    key: 'price',
    name: '가격 참고 정보',
    description: '같은 소분류 상품의 중앙값·25~75% 구간(서버 계산)',
  },
  {
    key: 'trend',
    name: '키워드 트렌드',
    description: '키워드별 주별 추이·성별·연령별 상대 관심도',
  },
];

const ALL_WAITING: AnalysisAgentStatuses = {
  category: 'waiting',
  price: 'waiting',
  trend: 'waiting',
};

/** SCR-017의 분석 상태. 작업 조회 결과(useIdeaAnalysis)를 컨테이너가 화면 상태로 바꿔 넘긴다. */
export type IdeaInputAnalysis =
  | { status: 'idle' }
  | { status: 'running'; agents: AnalysisAgentStatuses }
  | { status: 'failed'; error: AiJobError; agents: AnalysisAgentStatuses };

export interface IdeaInputPageProps {
  oneLiner: string;
  onOneLinerChange: (value: string) => void;
  /** 1차 분석 시작. 앞뒤 공백을 지운 한 줄 소개가 있을 때만 부른다. */
  onStart: (oneLiner: string) => void;
  /** 임시 저장(브라우저에만, ADR-005). */
  onSaveDraft: () => void;
  /** 마지막 임시 저장 시각(ISO). 있으면 저장 안내를 보인다(193:3826). */
  draftSavedAt?: string;
  analysis: IdeaInputAnalysis;
  onRouteChange?: (route: CreateRoute) => void;
  /** 분석을 끝내지 못했을 때 1차 없이 바로 만들기로 가는 길(공통 AI 오류). */
  onStartDirect?: () => void;
  /** 처음부터 시작을 누른 상태로 그린다(소개 누락 상태 미리보기). */
  initialHasSubmitAttempt?: boolean;
}

/**
 * SCR-017 아이디어 사전 분석 입력(1차 · 아이디어 입력). Figma 171:2839 기본 · 171:2972 소개 누락 · 171:3105 분석 중 ·
 * 171:3239 분류 불가 · 193:3826 임시 저장됨 · 171:3481 모바일 390.
 * 한 줄 소개 아래 범위 안내는 Figma 992:9169(기본)·992:9249(분류 불가)·997:9293(모바일)이고 분석 중·소개 누락에도 같은 자리에 둔다.
 * 한 줄 소개만 받고 원가·가격·용량은 받지 않는다(FR-005). 결과는 SCR-018에서 본다.
 */
export function IdeaInputPage({
  oneLiner,
  onOneLinerChange,
  onStart,
  onSaveDraft,
  draftSavedAt,
  analysis,
  onRouteChange,
  onStartDirect,
  initialHasSubmitAttempt = false,
}: IdeaInputPageProps) {
  const [hasSubmitAttempt, setHasSubmitAttempt] = useState(initialHasSubmitAttempt);
  const baseId = useId();
  const fieldId = `${baseId}-one-liner`;
  const sideHeadingId = `${baseId}-side-heading`;
  const trimmed = oneLiner.trim();
  const isRunning = analysis.status === 'running';
  const agents = analysis.status === 'idle' ? ALL_WAITING : analysis.agents;
  const fieldError = hasSubmitAttempt && !trimmed ? ONE_LINER_REQUIRED_MESSAGE : undefined;
  const error = analysis.status === 'failed' ? analysis.error : undefined;
  // 분류 불가는 입력을 고쳐 다시 시도하는 상태라(171:3239) 바로 만들기 길을 따로 두지 않는다.
  const canStartDirect = error && error.code !== IDEA_ANALYSIS_ERROR_CODES.categoryUnmapped;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isRunning) return;
    setHasSubmitAttempt(true);
    if (!trimmed) {
      document.getElementById(fieldId)?.focus();
      return;
    }
    onStart(trimmed);
  }

  return (
    <main
      data-screen-id={SCREEN_ID}
      className="mx-auto flex w-full max-w-360 flex-col gap-3.5 px-4 pt-4 pb-6 xl:gap-5 xl:px-36 xl:pt-8 xl:pb-12"
    >
      <CreateFlowHeader
        route="idea"
        onRouteChange={onRouteChange}
        steps={IDEA_ROUTE_STEPS}
        currentStepIndex={0}
        mobile={{ title: true, routeTabs: true }}
      />

      <div className="flex flex-col gap-3.5 xl:flex-row xl:items-start xl:gap-6">
        <form
          noValidate
          aria-label="아이디어 입력"
          onSubmit={handleSubmit}
          className="flex min-w-0 flex-col gap-3 rounded-md border border-line bg-surface p-4 xl:flex-1 xl:gap-4 xl:p-6"
        >
          <h2 className="text-h3 text-fg xl:text-h2">어떤 상품을 만들고 싶으신가요?</h2>
          {draftSavedAt && <Notice tone="success">{draftSavedText(draftSavedAt)}</Notice>}
          <TextField
            id={fieldId}
            label="상품 한 줄 소개"
            required
            value={oneLiner}
            readOnly={isRunning}
            onChange={(event) => onOneLinerChange(event.target.value)}
            errorMessage={fieldError}
            helperText={
              <>
                <span className="xl:hidden">종류와 핵심 특징이 드러나는 한 줄</span>
                <span className="max-xl:hidden">
                  상품 종류와 핵심 특징이 드러나는 명사형 한 줄 · 예: 마라맛 닭가슴살, 저당 초콜릿
                  그래놀라바
                </span>
              </>
            }
          />
          <CategoryScopeNotice />
          <p className="text-caption text-cap max-xl:hidden">
            원가·판매 가격·용량은 이 단계에서 받지 않아요. 다음 단계에서 직접 정해요.
          </p>
          {error && (
            <Notice
              tone="error"
              requestId={error.requestId}
              actions={
                canStartDirect &&
                onStartDirect && (
                  <Button size="sm" onClick={onStartDirect}>
                    상품 페이지 바로 만들기
                  </Button>
                )
              }
            >
              {ideaErrorMessage(error)}
            </Notice>
          )}
          {/*
            모바일(171:3481)은 시작 버튼이 위, 임시 저장이 아래다. DOM(포커스) 순서는 데스크톱 보이는 순서(임시 저장 → 시작)이고,
            모바일은 세로를 거꾸로 쌓아 모양을 맞춘다. 데스크톱·모바일 DOM을 하나로 맞출 수 없어 데스크톱을 택했다(ROC-273).
          */}
          <div className="flex flex-col-reverse gap-3 xl:flex-row xl:gap-2">
            <Button className="min-w-0 xl:flex-1" onClick={onSaveDraft}>
              임시 저장
            </Button>
            <Button
              type="submit"
              variant="point"
              className="min-w-0 xl:flex-1"
              aria-disabled={isRunning}
            >
              {isRunning ? (
                '분석 중…'
              ) : error ? (
                '다시 시도'
              ) : (
                <span>
                  1차 분석 시작<span aria-hidden="true"> →</span>
                </span>
              )}
            </Button>
          </div>
        </form>

        {/* 모바일 프레임(171:3481)에는 이 카드가 없다. 분석 중·실패에는 진행을 보여야 해서 그때만 보인다(Figma에 없음). */}
        <section
          aria-labelledby={sideHeadingId}
          className={cx(
            'flex flex-col gap-2.5 rounded-md border border-line bg-surface p-5 xl:w-105 xl:shrink-0',
            analysis.status === 'idle' && 'max-xl:hidden',
          )}
        >
          <h2 id={sideHeadingId} className="text-panel text-fg">
            1차 분석에서 확인하는 것
          </h2>
          <ul className="flex flex-col gap-2.5">
            {AGENTS.map((agent) => (
              <AgentRow
                key={agent.key}
                name={agent.name}
                description={agent.description}
                status={agents[agent.key]}
              />
            ))}
          </ul>
          <p className="text-caption text-cap">
            분석 결과는 검토용이에요. 최종 가격과 상품 정보는 기업이 정해요.
          </p>
          {isRunning && <p className="text-caption text-cap">보통 20초 안에 끝나요</p>}
        </section>
      </div>
      {/* 진행·오류 알림. 오른쪽 카드는 분석 전 모바일에서 숨겨지고 분석이 시작될 때 나타나므로, 늘 보이는 main 끝에 두고 문구만 바꾼다(WCAG 4.1.3). */}
      <AgentProgressStatus
        label="1차 분석"
        agents={AGENTS.map((agent) => ({ name: agent.name, status: agents[agent.key] }))}
      />
    </main>
  );
}
