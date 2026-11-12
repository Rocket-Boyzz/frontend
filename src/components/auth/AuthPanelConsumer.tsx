import panelBackground from '../../assets/auth/consumer-panel-bg.svg';
import { Logo, SERVICE_NAME } from '../ui';
import { AuthPanelBrand } from './AuthPanelBrand';
import { ConsumerPanelStage } from './ConsumerPanelStage';
import { useFitScale } from './useFitScale';
import { cx } from '../ui/classNames';

export interface AuthPanelConsumerProps {
  /** 큰 제목. 줄바꿈은 \n으로 넣는다. */
  title: string;
  /** 설명. 줄바꿈은 \n으로 넣는다. 한 줄이 패널 폭보다 길면 단어 단위로 다시 줄바꿈된다(break-keep). */
  sub: string;
}

/*
 * 낮은 화면에서도 그림을 포함한 모든 내용(로고 줄, 그림, 제목·설명, 각주)이 보이고 패널에 스크롤이 생기지 않게 하는 높이 대응(ROC-277).
 * 패널 높이 = 화면 높이(AuthShell h-dvh). 내용 높이는 글자 스타일(줄 높이)과 간격으로 계산했다(설명 2줄 기준).
 * - 글 정보(로고 줄 44, 제목·설명 149, 각주 18)와 위 48·아래 44 여백은 줄이지 않는다. 합 303.
 * - 그림(stage 508×400)은 칸(flex 0 1 400px, min-height 0)에 넣는다. 남는 높이가 400 이상이면 Figma 그대로(1440×900 기준)이고 더 키우지 않는다.
 *   남는 높이가 400보다 작으면 칸이 줄어들고, 그 높이에 맞춰 원래 비율 그대로 scale로 축소한다(useFitScale, 위쪽 가운데 기준).
 * - 칸 사이 최소 간격은 16(gap-4). 남는 높이는 지금처럼 justify-between으로 나눈다. 그래서 900에서는 간격 65.67 그대로다.
 * - 배율이 0.35(그림 높이 140) 아래가 되면 그림을 보이지 않게 한다(invisible). 칸은 그대로라 높이가 다시 늘면 바로 돌아온다. 이 값 아래에서는
 *   그림 안 가장 작은 글자(11~12px)가 4px 아래로 줄어 장식으로도 읽히지 않는다. 화면 높이로는 약 491(= 303 + 간격 48 + 140) 미만이다.
 * - 글 정보만 들어갈 높이(303 + 간격 48 = 351)보다 낮은 화면은 사실상 없지만, 대비해 352 미만에서 위아래 여백 48·44 → 32·32, 제목·설명 간격 14 → 8로
 *   줄이고 그래도 모자라면 패널 안에서 세로 스크롤한다. 흐린 원 배경은 스크롤 영역 밖(패널 배경)에 있어 움직이지 않는다.
 * 그림은 aria-hidden 장식이라 줄이거나 감춰도 화면 읽기 프로그램이 읽는 내용은 같다.
 */
/** Figma Auth Panel/Consumer stage(206:118)의 높이. 이보다 큰 칸에서도 키우지 않는다. */
const STAGE_HEIGHT = 400;
/** 이 배율보다 작아지면 그림을 감춘다. */
const STAGE_MIN_SCALE = 0.35;

/**
 * 소비자 로그인·가입 화면 왼쪽 브랜드 패널. Figma Auth Panel/Consumer(206:107).
 * 너비 620, 연보라(indigo/50 = bg/tint) 바탕 + 흐린 원 배경 + 가상 구매 장식 그림. Title·Sub만 화면마다 바꾼다.
 * 1024px 이상에서만 보인다(좁은 화면은 AuthMobileHeader).
 */
export function AuthPanelConsumer({ title, sub }: AuthPanelConsumerProps) {
  const {
    setElement: setStageSlot,
    scale: stageScale,
    isTooSmall: isStageTooSmall,
  } = useFitScale<HTMLDivElement>(STAGE_HEIGHT, STAGE_MIN_SCALE);
  return (
    <aside className="relative hidden w-155 shrink-0 flex-col overflow-hidden bg-tint @container-size lg:flex">
      <img
        src={panelBackground}
        alt=""
        width={620}
        height={900}
        className="pointer-events-none absolute top-0 left-0 max-w-none"
      />
      <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-y-auto gap-4 px-14 pt-12 pb-11 ch-below-352:pt-8 ch-below-352:pb-8">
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

        {/* 그림 칸: 남는 높이만큼만 차지하고(최대 400), 줄어들면 그 높이에 맞춰 그림을 축소한다. 배율 계산에 칸 높이를 읽으므로 감출 때도 칸은 둔다. */}
        <div
          ref={setStageSlot}
          data-stage-slot=""
          className={cx('min-h-0 shrink basis-100', isStageTooSmall && 'invisible')}
        >
          <ConsumerPanelStage
            style={stageScale === 1 ? undefined : { scale: stageScale }}
            className="origin-top"
          />
        </div>

        <div className="flex flex-col gap-3.5 ch-below-352:gap-2">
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
