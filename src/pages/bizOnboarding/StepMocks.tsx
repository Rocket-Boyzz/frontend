import type { ReactNode } from 'react';
import { Icon } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import { AgentRow } from '../biz/AgentRow';
import { TagBadge } from '../biz/AnalysisBadges';
import { MockButton, MockField, MockScale } from './mockParts';

/*
 * 진행 방식 단계 카드 안의 예시 부품(Figma step card 1~4 안 906:16322~). 모두 장식이다.
 * 모바일 Figma는 같은 카드를 너비 318로 줄여 놓아, 단계마다 데스크톱 카드 너비를 넘겨 MockScale로 줄인다(부모가 더 좁으면 그만큼 더 줄어든다).
 */

/** 모바일에서 예시 카드가 차지하는 너비(회색 상자 350 − 좌우 여백 32). */
const MOBILE_MOCK_WIDTH = 318;

/** 단계 카드 안 흰 예시 카드 바탕(Figma Frame: 테두리 line, 모서리 20, 안쪽 24, 그림자 stage-card). */
function StageCard({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div
      className={cx(
        'flex flex-col gap-4 rounded-card border border-line bg-surface p-6 shadow-stage-card',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** 1단계: 아이디어 입력칸 + 에이전트 진행 줄(Field 2개, Agent Row). */
export function IdeaInputMock() {
  return (
    <MockScale designWidth={440} figmaWidth={MOBILE_MOCK_WIDTH}>
      <StageCard className="w-110">
        <div className="flex items-center justify-between whitespace-nowrap">
          <p className="text-h3 text-fg">1차 아이디어 입력</p>
          <p className="text-caption text-cap">STEP 1/2</p>
        </div>
        <MockField
          label="상품 아이디어"
          value="매콤한 닭가슴살을 넣은 1인분 컵밥. 전자레인지 2분이면 완성."
          isTextarea
        />
        <MockField label="예상 판매가" value="4,900원" />
        <ul>
          <AgentRow name="카테고리 분류" description="간편식 > 컵밥·덮밥" status="done" />
        </ul>
      </StageCard>
    </MockScale>
  );
}

const DRAFT_TAGS = ['#고단백', '#1인분', '#전자레인지'] as const;

/** 2단계: AI 소개문 초안(제안 태그, 소개문, 해시태그, 버튼 2개). */
export function IntroDraftMock() {
  return (
    <MockScale designWidth={460} figmaWidth={MOBILE_MOCK_WIDTH}>
      <StageCard className="w-115">
        <div className="flex items-center gap-2">
          <p className="text-h3 whitespace-nowrap text-fg">AI 소개문 초안</p>
          <TagBadge kind="suggest">제안</TagBadge>
        </div>
        <p className="rounded-xl bg-tint p-4 text-body-lg text-fg2">
          바쁜 점심, 전자레인지 2분이면 충분해요. 결대로 찢은 닭가슴살에 매콤한 소스를 더해 든든한
          한 끼를 완성했어요.
        </p>
        <ul className="flex gap-1.5">
          {DRAFT_TAGS.map((tag) => (
            <li
              key={tag}
              className="rounded-full bg-sunk px-2.5 py-1 text-body-sm-strong whitespace-nowrap text-fg2"
            >
              {tag}
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <MockButton variant="primary">초안 적용</MockButton>
          <MockButton variant="default">다시 만들기</MockButton>
        </div>
      </StageCard>
    </MockScale>
  );
}

const CHECK_ITEMS = [
  { label: '필수 정보가 모두 입력됐어요', result: 'pass' },
  { label: '금지 표현이 없어요', result: 'pass' },
  { label: '대표 이미지를 확인하고 있어요', result: 'pending', note: '운영자가 직접 확인해요' },
] as const;

/** 3단계: 운영자 검토(승인 대기 배지, 검사 항목 Check Item 3개, 버튼 2개). */
export function ReviewMock() {
  return (
    <MockScale designWidth={440} figmaWidth={MOBILE_MOCK_WIDTH}>
      <StageCard className="w-110">
        <div className="flex items-center justify-between">
          <p className="text-h3 whitespace-nowrap text-fg">매콤 닭가슴살 컵밥</p>
          <span className="rounded-xs bg-point px-1.5 py-0.5 text-badge whitespace-nowrap text-on-point">
            승인 대기
          </span>
        </div>
        {CHECK_ITEMS.map((item) => (
          <div key={item.label} className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              {item.result === 'pass' ? (
                <Icon name="check" size={16} className="text-ok" />
              ) : (
                <Icon name="dash" size={16} className="text-cap" />
              )}
              <p className="text-body-sm whitespace-nowrap text-fg">{item.label}</p>
            </div>
            {'note' in item && (
              <p className="text-caption whitespace-nowrap text-cap">{item.note}</p>
            )}
          </div>
        ))}
        <div className="flex gap-2">
          <MockButton variant="primary">진열 승인</MockButton>
          <MockButton variant="default">수정 요청</MockButton>
        </div>
      </StageCard>
    </MockScale>
  );
}

/**
 * Figma Metric Card(114:115). 4단계 카드 안에서는 1.2배로 키워 쓴다(데스크톱 프레임의 카드 너비 218.4 = 182 × 1.2).
 * 변화 줄의 두 번째 값(+4.2%p 등)은 프레임 그대로 err 색이다.
 */
function MetricCard({
  label,
  value,
  base,
  detail,
  delta,
}: {
  label: string;
  value: string;
  base: string;
  detail: string;
  delta: string;
}) {
  return (
    <div
      style={{ zoom: 1.2 }}
      className="flex w-45.5 flex-col gap-1 rounded-md border border-line bg-surface p-4"
    >
      <p className="text-caption text-sub">{label}</p>
      <p className="text-kpi whitespace-nowrap text-fg">{value}</p>
      <p className="text-caption text-cap">{base}</p>
      <p className="flex flex-wrap items-center gap-x-1 text-caption whitespace-nowrap">
        <span className="text-cap">{detail}</span>
        <span className="text-err">{delta}</span>
      </p>
    </div>
  );
}

/** 4단계: Metric Card 2개 + AI 인사이트 카드. 전체 너비는 2 × 218.4 + 12 = 448.8이다. */
export function MetricInsightMock() {
  return (
    <MockScale designWidth={448.8} figmaWidth={MOBILE_MOCK_WIDTH}>
      <div className="flex w-fit flex-col gap-3">
        <div className="flex gap-3">
          <MetricCard
            label="상세 조회율"
            value="31.4%"
            base="노출 9,860 중"
            detail="상세 조회 3,096"
            delta="+4.2%p"
          />
          <MetricCard
            label="가상 구매"
            value="57건"
            base="상세 조회 대비"
            detail="전환율 1.8%"
            delta="+12건"
          />
        </div>
        <div className="flex w-0 min-w-full flex-col gap-1.5 rounded-md border border-line bg-surface p-4 text-body-sm drop-shadow-insight-stage">
          <p className="font-bold whitespace-nowrap text-sub">AI 인사이트 · 핵심 고객</p>
          <p className="text-fg">
            30대 남성의 상세 조회율이 34.2%로 가장 높아요. 이 고객층을 중심으로 출시를 검토해
            보세요.
          </p>
        </div>
      </div>
    </MockScale>
  );
}
