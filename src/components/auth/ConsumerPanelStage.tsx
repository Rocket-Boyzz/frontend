import type { CSSProperties } from 'react';
import cardCirclePrimary from '../../assets/auth/card-circle-primary.svg';
import cardCircleWhite from '../../assets/auth/card-circle-white.svg';
import confettiDot10 from '../../assets/auth/confetti-dot-10.svg';
import confettiDot6 from '../../assets/auth/confetti-dot-6.svg';
import confettiDot8 from '../../assets/auth/confetti-dot-8.svg';
import iconCart from '../../assets/auth/icon-cart-18.svg';
import iconCheck from '../../assets/auth/icon-check-14.svg';
import iconTap from '../../assets/auth/icon-tap-40.svg';
import sampleProduct from '../../assets/auth/sample-product.jpg';
import { cx, PRODUCT_PHOTO_EDGE_CLASS } from '../ui/classNames';

/*
 * Figma Auth Panel/Consumer의 stage(206:118, 508×400) 장식 그림.
 * 기울어진 요소는 Figma처럼 "회전 전 경계 상자(flex 가운데 정렬) + 안쪽 요소 회전"으로 옮겼다.
 * 경계 상자 좌표·크기는 Figma 프레임 좌표를 그대로 쓴 한 번만 쓰는 값이라 테마 토큰으로 만들지 않았다.
 */
export function ConsumerPanelStage({
  className,
  style,
}: {
  className?: string;
  /** 낮은 화면에서 비례 축소할 때 scale을 넘긴다(AuthPanelConsumer). 크기는 508×400 그대로 두고 그린 모습만 줄인다. */
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      style={style}
      className={cx('relative h-100 w-127 shrink-0', className)}
    >
      {/* 색종이 */}
      <div className="absolute top-4 left-27.5 flex h-[16.471px] w-[14.128px] items-center justify-center">
        <div className="h-[14.4px] w-2 -rotate-30 rounded-hair bg-tint2" />
      </div>
      <img src={confettiDot6} alt="" width={6} height={6} className="absolute top-27.5 left-62.5" />
      <div className="absolute top-81.25 left-105 flex h-[20.588px] w-[17.66px] items-center justify-center">
        <div className="h-4.5 w-2.5 -rotate-30 rounded-hair bg-point" />
      </div>
      <img src={confettiDot8} alt="" width={8} height={8} className="absolute top-82.5 left-7.5" />
      <div className="absolute top-41 left-117.5 flex h-[24.706px] w-[21.192px] items-center justify-center">
        <div className="h-[21.6px] w-3 -rotate-30 rounded-hair bg-primary" />
      </div>
      <img src={confettiDot10} alt="" width={10} height={10} className="absolute top-5 left-50" />

      {/* 가상 카드 */}
      <div className="absolute top-14.5 left-[-17.15px] flex h-[183.096px] w-[256.247px] items-center justify-center">
        <div className="relative h-37 w-59 shrink-0 rotate-9 overflow-hidden rounded-pill bg-primary shadow-float">
          <img
            src={cardCirclePrimary}
            alt=""
            width={200}
            height={200}
            className="absolute -top-17.5 left-30 max-w-none"
          />
          <img
            src={cardCircleWhite}
            alt=""
            width={120}
            height={120}
            className="absolute top-22.5 -left-10 max-w-none"
          />
          <span className="absolute top-12 left-5 h-6.5 w-8.5 rounded-sm bg-point" />
          <span className="absolute top-5 left-5 text-badge whitespace-nowrap text-on-ink opacity-80">
            VIRTUAL CARD
          </span>
          <span className="absolute top-4.5 left-41.5 text-body-sm-strong whitespace-nowrap text-on-ink">
            내일의 장
          </span>
          <span className="absolute top-22 left-5 text-body-sm-strong tracking-card-number whitespace-pre text-on-ink">
            {'0000  0000  0000  0000'}
          </span>
          <span className="absolute top-28.5 left-5 text-caption whitespace-nowrap text-on-ink opacity-75">
            결제 한도 무제한 · 청구 0원
          </span>
        </div>
      </div>

      {/* 구매 버튼 */}
      <div className="absolute top-65.5 left-[37.44px] flex h-[57.83px] w-[172.331px] items-center justify-center">
        <div className="flex shrink-0 rotate-3 items-center gap-2 rounded-full bg-ink px-5 py-3.5 shadow-sticker">
          <img src={iconCart} alt="" width={18} height={18} />
          <span className="text-body-strong whitespace-nowrap text-on-ink">4,900원 구매하기</span>
        </div>
      </div>
      <div className="absolute top-75 left-[187.68px] flex size-[47.442px] items-center justify-center">
        <img src={iconTap} alt="" width={40} height={40} className="shrink-0 rotate-12" />
      </div>

      {/* 주문 완료 영수증 */}
      <div className="absolute top-[6.98px] left-65.5 flex h-[275.39px] w-[261.473px] items-center justify-center">
        <div className="flex w-61 shrink-0 -rotate-4 flex-col gap-3 rounded-card bg-surface p-5 shadow-float">
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full bg-ok">
              <img src={iconCheck} alt="" width={14} height={14} />
            </span>
            <span className="text-body-strong text-fg">주문 완료</span>
          </div>
          <div className="flex items-center gap-3">
            <img
              src={sampleProduct}
              alt=""
              width={52}
              height={52}
              // 흰 카드 위 샘플 상품 사진이라 상품 사진과 같은 안쪽 1px 외곽선을 둔다(ROC-277). 크기·모서리는 Figma 그대로다.
              className={cx('size-13 shrink-0 rounded-xl object-cover', PRODUCT_PHOTO_EDGE_CLASS)}
            />
            <div className="flex flex-col gap-0.5 whitespace-nowrap">
              <span className="text-body-strong text-fg">버터풍미 오징어채</span>
              <span className="text-caption text-cap">1개 · 가상 카드</span>
            </div>
          </div>
          <span className="h-px w-full bg-line3" />
          <div className="flex items-center justify-between text-body-sm">
            <span className="text-sub">상품 금액</span>
            <span className="text-body-sm-strong text-fg">4,900원</span>
          </div>
          <div className="flex items-center justify-between text-body-sm">
            <span className="text-sub">배송비</span>
            <span className="text-body-sm-strong text-fg">0원</span>
          </div>
          <span className="h-px w-full bg-line3" />
          <div className="flex items-center justify-between">
            <span className="text-body-strong text-fg">실제 결제</span>
            <span className="flex items-baseline gap-1.5">
              <span className="text-caption text-cap line-through">4,900원</span>
              <span className="text-price text-primary">0원</span>
            </span>
          </div>
        </div>
      </div>

      {/* 구매 완료 스탬프 */}
      <div className="absolute top-61.5 left-[409.68px] flex size-[101.826px] items-center justify-center">
        <div className="flex size-21 shrink-0 rotate-14 flex-col items-center justify-center rounded-full border-3 border-surface bg-point text-center text-body-sm-strong text-ink shadow-sticker">
          <span>구매</span>
          <span>완료!</span>
        </div>
      </div>

      {/* 칩 */}
      <div className="absolute top-1 left-[-3.76px] flex h-[45.524px] w-[96.254px] items-center justify-center">
        <span className="shrink-0 rotate-6 rounded-full bg-surface px-3.5 py-2 text-body-sm-strong whitespace-nowrap text-ink shadow-sticker">
          장바구니 +1
        </span>
      </div>
      <div className="absolute top-87.5 left-[148.12px] flex h-[42.911px] w-[134.702px] items-center justify-center">
        <span className="shrink-0 rotate-3 rounded-full bg-ink px-3.5 py-2 text-body-sm-strong whitespace-nowrap text-on-ink shadow-sticker">
          결제 0원 · 배송 0원
        </span>
      </div>
    </div>
  );
}
