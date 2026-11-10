import panelBackground from '../../assets/auth/consumer-panel-bg.svg';
import { Logo, SERVICE_NAME } from '../ui';
import { AuthPanelBrand } from './AuthPanelBrand';
import { ConsumerPanelStage } from './ConsumerPanelStage';

export interface AuthPanelConsumerProps {
  /** 큰 제목. 줄바꿈은 \n으로 넣는다. */
  title: string;
  /** 설명. 줄바꿈은 \n으로 넣는다. 한 줄이 패널 폭보다 길면 단어 단위로 다시 줄바꿈된다(break-keep). */
  sub: string;
}

/*
 * 낮은 화면에서 글 정보(로고·역할 칩, 제목, 설명, 각주)가 잘리지 않게 하는 높이 구간.
 * 패널 높이 = 화면 높이(AuthShell h-dvh). 내용 높이는 글자 스타일(줄 높이)과 간격으로 계산했다(설명 2줄 기준).
 * - 기본(Figma 1440×900): 위 48·아래 44 + 로고 줄 44 + 그림 400 + 제목·설명 149 + 각주 18 ≈ 703
 * - 1단계: 704 미만에서 그림(stage, 장식)을 숨긴다. 숨긴 뒤 내용 높이 ≈ 303
 * - 2단계: 304 미만에서 위아래 여백 48·44 → 32·32, 제목·설명 간격 14 → 8. 내용 높이 ≈ 269
 * - 3단계: 그보다 낮으면 패널 안에서 세로 스크롤한다. 흐린 원 배경은 스크롤 영역 밖(패널 배경)에 있어 움직이지 않는다.
 * 그림은 aria-hidden 장식이라 숨겨도 화면 읽기 프로그램이 읽는 내용은 같다.
 */

/**
 * 소비자 로그인·가입 화면 왼쪽 브랜드 패널. Figma Auth Panel/Consumer(206:107).
 * 너비 620, 연보라(indigo/50 = bg/tint) 바탕 + 흐린 원 배경 + 가상 구매 장식 그림. Title·Sub만 화면마다 바꾼다.
 * 1024px 이상에서만 보인다(좁은 화면은 AuthMobileHeader).
 */
export function AuthPanelConsumer({ title, sub }: AuthPanelConsumerProps) {
  return (
    <aside className="relative hidden w-155 shrink-0 flex-col overflow-hidden bg-tint lg:flex">
      <img
        src={panelBackground}
        alt=""
        width={620}
        height={900}
        className="pointer-events-none absolute top-0 left-0 max-w-none"
      />
      <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-y-auto px-14 pt-12 pb-11 h-below-304:pt-8 h-below-304:pb-8">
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

        <ConsumerPanelStage className="h-below-704:hidden" />

        <div className="flex flex-col gap-3.5 h-below-304:gap-2">
          <p className="text-display-section whitespace-pre-line text-fg">{title}</p>
          <p className="text-body-lg break-keep whitespace-pre-line text-fg2">{sub}</p>
        </div>

        <p className="text-caption text-sub">
          결제와 배송은 실제로 일어나지 않아요 · 이름 없이 통계로만 집계
        </p>
      </div>
    </aside>
  );
}
