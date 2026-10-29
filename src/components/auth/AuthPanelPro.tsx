import { ReactionMockCard } from '../brand/ReactionMockCard';
import { Logo, SERVICE_NAME } from '../ui';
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
    pillClass: 'bg-navy-tint text-primary',
  },
  {
    name: '마라 두부면 볶음',
    meta: '면하루 · 진열 중 수정',
    status: '수정 요청',
    pillClass: 'bg-tint text-primary',
  },
  {
    name: '저당 초코 그래놀라바',
    meta: '오늘간식 · 재요청',
    status: '재요청',
    pillClass: 'bg-ok-tint text-ok',
  },
];

/** Role=운영자 예시 카드(204:233). 진열 요청 대기열을 닮은 장식. */
function OperatorQueueMock() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 shadow-mock">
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

/**
 * 기업·운영자 로그인/가입 화면 왼쪽 브랜드 패널. Figma Auth Panel/Pro(204:267, Role=기업 204:107·운영자 204:190).
 * 너비 620, 남색 바탕 + 48px 격자 + 위쪽 3px 강조선. 1024px 이상에서만 보인다(좁은 화면은 AuthMobileHeader).
 */
export function AuthPanelPro({ role, title, sub }: AuthPanelProProps) {
  const content = ROLE_CONTENT[role];

  return (
    <aside className="relative hidden w-155 shrink-0 flex-col justify-between overflow-hidden bg-ink px-14 pt-12 pb-11 lg:flex">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-12 right-0 bottom-0 left-12 grid-lines"
      />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-0.75 bg-tint2" />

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

      <div className="relative flex flex-col gap-6">
        <p className="text-badge tracking-eyebrow whitespace-pre text-tint2">{content.eyebrow}</p>
        <p className="text-display-section whitespace-pre-line text-on-ink">{title}</p>
        <p className="text-body-lg text-on-ink opacity-72">{sub}</p>
        {role === 'company' ? (
          <ReactionMockCard
            productName="버터풍미 오징어채"
            summary="테스트 3주차 · 20대 여성 반응 높음"
            kpis={[
              { label: '노출', value: '1,204' },
              { label: '상세 조회율', value: '25.9%' },
              { label: '가상 구매', value: '48건' },
            ]}
          />
        ) : (
          <OperatorQueueMock />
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

      <p className="relative text-caption text-on-ink opacity-45">{content.footnote}</p>
    </aside>
  );
}
