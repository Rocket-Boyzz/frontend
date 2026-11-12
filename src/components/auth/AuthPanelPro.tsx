import { GridLines } from '../brand/GridLines';
import { ReactionMockCard } from '../brand/ReactionMockCard';
import { Logo, SERVICE_NAME } from '../ui';
import { cx } from '../ui/classNames';
import { AuthPanelBrand } from './AuthPanelBrand';

export type ProRole = 'company' | 'operator';

export interface AuthPanelProProps {
  role: ProRole;
  /** 큰 제목. 줄바꿈은 \n으로 넣는다. */
  title: string;
  sub: string;
}

interface ProcessStep {
  number: string;
  label: string;
}

interface RoleContent {
  roleLabel: string;
  eyebrow: string;
  steps: readonly ProcessStep[];
  footnote: string;
}

/** Figma Auth Panel/Pro(204:267)의 Role별 고정 내용. Title·Sub만 화면마다 바꾼다(Figma 설명). */
const ROLE_CONTENT: Record<ProRole, RoleContent> = {
  company: {
    roleLabel: '기업',
    eyebrow: 'FOR BUSINESS  ·  출시 전 수요 검증',
    steps: [
      { number: '01', label: '상품 페이지 초안' },
      { number: '02', label: '운영자 검토·진열' },
      { number: '03', label: '반응 리포트' },
    ],
    footnote: '기업은 자사 상품과 그 반응만 볼 수 있어요 · 소비자 개인 정보는 받지 않아요',
  },
  operator: {
    roleLabel: '운영자',
    eyebrow: 'OPERATIONS  ·  진열 검토 콘솔',
    steps: [
      { number: '01', label: '요청 내용 확인' },
      { number: '02', label: '승인 또는 반려' },
      { number: '03', label: '장보기 진열' },
    ],
    footnote: '운영자 계정은 따로 발급해요 · 데스크톱 전용',
  },
};

interface QueueRow {
  name: string;
  meta: string;
  status: string;
  pillClass: string;
}

const OPERATOR_QUEUE: readonly QueueRow[] = [
  {
    name: '매콤 닭가슴살 컵밥',
    meta: '가온식품 · 신규',
    status: '승인 대기',
    pillClass: 'bg-tint text-primary-ink',
  },
  {
    name: '마라 두부면 볶음',
    meta: '면하루 · 진열 중 수정',
    status: '수정 요청',
    pillClass: 'bg-tint text-primary-ink',
  },
  {
    name: '저당 초코 그래놀라바',
    meta: '오늘간식 · 재요청',
    status: '재요청',
    pillClass: 'bg-ok-tint text-ok',
  },
];

/** Role=운영자 예시 카드(204:233). 진열 요청 대기열을 닮은 장식. */
function OperatorQueueMock({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx('flex flex-col gap-4 rounded-2xl bg-surface p-5 shadow-mock', className)}
    >
      <div className="flex items-center justify-between">
        <p className="text-body-strong text-fg">진열 요청 대기열</p>
        <p className="text-caption text-cap">처리할 요청 3</p>
      </div>
      {OPERATOR_QUEUE.map((row) => (
        <div key={row.name} className="flex items-center justify-between rounded-tile bg-sunk p-3">
          <div className="flex flex-col gap-0.5">
            <p className="text-body-sm-strong text-fg">{row.name}</p>
            <p className="text-caption text-cap">{row.meta}</p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-badge ${row.pillClass}`}>
            {row.status}
          </span>
        </div>
      ))}
      <p className="text-caption text-cap">오래된 요청부터 · 예시 데이터</p>
    </div>
  );
}

/*
 * 낮은 화면에서 글 정보(로고·역할 칩, 머리말, 제목, 설명, 단계, 각주)가 잘리지 않게 하는 높이 구간.
 * 패널 높이 = 화면 높이(AuthShell h-dvh). 내용 높이는 글자 스타일(줄 높이)과 간격으로 계산했다(설명 2줄 기준).
 * - 기본(Figma 1440×900): 위 48·아래 44 + 로고 줄 44 + 본문(간격 24) + 각주 18
 *   기업 = 92 + 44 + 580(예시 카드 286 포함) + 18 ≈ 735 / 운영자 = 92 + 44 + 606(대기열 카드 334 포함) + 18 ≈ 760
 * - 1단계: 그보다 낮으면 예시 카드(장식)를 숨긴다. 기업 736 미만, 운영자 760 미만.
 *   숨긴 뒤 내용 높이: 기업 ≈ 425, 운영자 ≈ 403
 * - 2단계: 426 미만에서 위아래 여백 48·44 → 32·32, 본문 간격 24 → 16. 내용 높이: 기업 ≈ 373, 운영자 ≈ 351
 * - 3단계: 그보다 낮으면 패널 안에서 세로 스크롤한다. 격자·강조선은 스크롤 영역 밖(패널 배경)에 있어 움직이지 않는다.
 * 예시 카드는 aria-hidden 장식이라 숨겨도 화면 읽기 프로그램이 읽는 내용은 같다.
 */
const MOCK_HIDDEN_BELOW: Record<ProRole, string> = {
  company: 'ch-below-736:hidden',
  operator: 'ch-below-760:hidden',
};

/**
 * 기업·운영자 로그인/가입 화면 왼쪽 브랜드 패널. Figma Auth Panel/Pro(204:267, Role=기업 204:107·운영자 204:190).
 * 너비 620, 남색 바탕 + 48px 격자 + 위쪽 3px 강조선. 1024px 이상에서만 보인다(좁은 화면은 AuthMobileHeader).
 */
export function AuthPanelPro({ role, title, sub }: AuthPanelProProps) {
  const content = ROLE_CONTENT[role];

  return (
    <aside className="relative hidden w-155 shrink-0 flex-col overflow-hidden bg-ink @container-size lg:flex">
      <GridLines />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-0.75 bg-tint2" />
      <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-y-auto px-14 pt-12 pb-11 ch-below-426:pt-8 ch-below-426:pb-8">
        <AuthPanelBrand
          plate={
            <span className="flex size-11 items-center justify-center rounded-xl bg-surface">
              <Logo variant="symbol" alt="" className="size-8" />
            </span>
          }
          nameClassName="text-on-ink"
          role={
            <span className="rounded-full border border-on-ink px-2.5 py-0.75 text-badge text-on-ink">
              {content.roleLabel}
            </span>
          }
        >
          {SERVICE_NAME}
        </AuthPanelBrand>

        <div className="flex flex-col gap-6 ch-below-426:gap-4">
          <p className="text-badge tracking-eyebrow whitespace-pre text-tint2">{content.eyebrow}</p>
          <p className="text-display-section whitespace-pre-line text-on-ink">{title}</p>
          <p className="text-body-lg text-on-ink opacity-72">{sub}</p>
          {role === 'company' ? (
            <ReactionMockCard
              className={MOCK_HIDDEN_BELOW.company}
              productName="버터풍미 오징어채"
              summary="테스트 3주차 · 20대 여성 반응 높음"
              kpis={[
                { label: '노출', value: '1,204' },
                { label: '상세 조회율', value: '25.9%' },
                { label: '가상 구매', value: '48건' },
              ]}
            />
          ) : (
            <OperatorQueueMock className={MOCK_HIDDEN_BELOW.operator} />
          )}
          <ol className="flex gap-2.5">
            {content.steps.map((step) => (
              <li
                key={step.number}
                className="flex min-w-0 flex-1 flex-col gap-1 border-t border-on-ink pt-3"
              >
                <span className="text-badge text-tint2">{step.number}</span>
                <span className="text-body-sm text-on-ink opacity-85">{step.label}</span>
              </li>
            ))}
          </ol>
        </div>

        <p className="text-caption text-on-ink opacity-50">{content.footnote}</p>
      </div>
    </aside>
  );
}
