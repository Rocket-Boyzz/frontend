import panelBackground from '../../assets/auth/consumer-panel-bg.svg';
import { Logo, SERVICE_NAME } from '../ui';
import { AuthPanelBrand } from './AuthPanelBrand';
import { ConsumerPanelStage } from './ConsumerPanelStage';

export interface AuthPanelConsumerProps {
  /** 큰 제목. 줄바꿈은 \n으로 넣는다. */
  title: string;
  sub: string;
}

/**
 * 소비자 로그인·가입 화면 왼쪽 브랜드 패널. Figma Auth Panel/Consumer(206:107).
 * 너비 620, 연보라(indigo/50 = bg/tint) 바탕 + 흐린 원 배경 + 가상 구매 장식 그림. Title·Sub만 화면마다 바꾼다.
 * 1024px 이상에서만 보인다(좁은 화면은 AuthMobileHeader).
 */
export function AuthPanelConsumer({ title, sub }: AuthPanelConsumerProps) {
  return (
    <aside className="relative hidden w-155 shrink-0 flex-col justify-between overflow-hidden bg-tint px-14 pt-12 pb-11 lg:flex">
      <img
        src={panelBackground}
        alt=""
        width={620}
        height={900}
        className="pointer-events-none absolute top-0 left-0 max-w-none"
      />

      <AuthPanelBrand
        plate={
          <span className="flex size-11 items-center justify-center rounded-xl bg-surface shadow-logo">
            <Logo variant="symbol" alt="" className="size-8" />
          </span>
        }
        nameClassName="text-fg"
        role={
          <span className="rounded-full bg-point px-2.5 py-1 text-badge text-ink">가상 쇼핑</span>
        }
      >
        {SERVICE_NAME}
      </AuthPanelBrand>

      <ConsumerPanelStage />

      <div className="relative flex flex-col gap-3.5">
        <p className="text-display-section whitespace-pre-line text-fg">{title}</p>
        <p className="text-body-lg text-fg2">{sub}</p>
      </div>

      <p className="relative text-caption text-sub">
        결제와 배송은 실제로 일어나지 않아요 · 이름 없이 통계로만 집계
      </p>
    </aside>
  );
}
