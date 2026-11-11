import { type CSSProperties, type ReactNode, useId } from 'react';
import { formatPrice } from '../../components/shop/formatPrice';
import testPriceDot from '../../assets/dashboard/test-price-dot-14.svg';
import { cx } from '../../components/ui/classNames';
import { formatSignedPercent } from './dashboardFormat';
import type { ProductMetrics, ProposedDashboardMetrics } from './dashboardTypes';
import {
  anchorOf,
  dotFraction,
  type LabelAnchor,
  type PricePlace,
  placeOf,
  plotFraction,
  plotLeft,
  RANGE_LEFT_PERCENT,
  RANGE_WIDTH_PERCENT,
  rangeFraction,
} from './pricePositionLayout';

/*
 * SCR-023 테스트 가격의 카테고리 안 위치(ROC-200, Figma 117:2189). 25~75% 값 띠, 중앙값 세로선, 테스트 가격 점을 한 줄에 그린다.
 * 값은 응답 proposed.pricePosition이다. 가격은 모두 100g(ml)당 원이고(공통 ADR-041 제안, 프론트 ADR 2026-11-03-price-stats-median-fields),
 * 테스트 가격(unitPrice)도 서버가 환산한 값만 쓰고 직접 환산하지 않는다(unitPrice가 없는 응답은 파서가 pricePosition 블록을 비운다). Figma 문구에는 "100g당"이 없어 설명 문장과 테스트 가격 글에 붙였다.
 * Figma 모바일 프레임(123:2363)에는 이 패널이 없어 데스크톱과 같은 구성을 좁은 너비에 맞춰 그린다(그림 너비에 대한 비율 좌표).
 *
 * - 테스트 가격이 25% 값 미만·75% 값 초과여도 점은 그림 안에 그리고(pricePositionLayout.dotFraction), 글에 "25% 값 미만"·"75% 값 초과"를 붙인다.
 * - pricePosition이 null이면(backend: 중량 정보 없는 상품·카테고리 없음·세부 카테고리 아님·단위 불일치·같은 소분류 표본 부족) 이유를 안내한다.
 *   서버가 이유를 구분해 주지 않아 가능한 이유를 함께 적는다. Figma에 이 상태 프레임이 없어 기존 토큰으로 만들었다.
 * - 그림은 글자로도 읽을 수 있다: 값은 모두 글자이고, 화면 읽기 프로그램에는 띠 안·아래·위를 말로 알려 준다(NFR-012).
 */

type PricePosition = NonNullable<ProposedDashboardMetrics['pricePosition']>;

export const PRICE_POSITION_UNAVAILABLE =
  '가격 위치를 계산하지 못했어요. 상품의 전체 중량 정보가 없거나, 같은 소분류의 기존 상품이 적어 가격 기준을 만들 수 없는 경우예요.';

const PLACE_NOTE: Record<PricePlace, string> = {
  below: ' · 25% 값 미만',
  within: '',
  above: ' · 75% 값 초과',
};

const PLACE_SPEECH: Record<PricePlace, string> = {
  below: '25% 값보다 낮아요',
  within: '25~75% 구간 안이에요',
  above: '75% 값보다 높아요',
};

/**
 * 테스트 가격 글. 그림 너비 526 기준 위치(Figma 117:2189)는 xl 이상에서 그대로다.
 * xl 미만은 Figma 프레임이 없고 그림이 258~330으로 좁아져, 글이 그림보다 넓거나(320에서 "· 75% 값 초과"까지 271) 가운데 맞춤이 가장자리를 넘는다(ROC-274).
 * 그래서 글 폭을 그림 안으로 제한해 줄바꿈을 허용하고(아래 끝 고정이라 두 줄이 되면 위로 자란다), 가운데 맞춤은 점 위치만큼 밀어 가장자리 안에 둔다.
 */
const TEST_LABEL_CLASS =
  'top-2.5 text-body-sm-strong text-fg2 max-xl:top-auto max-xl:bottom-20 max-xl:w-max max-xl:max-w-full max-xl:whitespace-normal';

const PANEL_CLASS =
  'flex flex-col gap-2.5 rounded-md border border-line3 bg-surface px-3.5 py-4 xl:gap-3 xl:p-5';

/** "100g당 "(ml 카테고리는 "100ml당 "). 단위가 응답에 없으면 붙이지 않는다. */
function perUnit(amountUnit: PricePosition['amountUnit']): string {
  return amountUnit ? `100${amountUnit}당 ` : '';
}

export function PricePositionPanel({ metrics }: { metrics: ProductMetrics }) {
  const titleId = useId();
  const price = metrics.proposed?.pricePosition;
  const categoryName = metrics.proposed?.categoryBaseline?.categoryName;

  return (
    <section aria-labelledby={titleId} className={PANEL_CLASS}>
      <h3 id={titleId} className="text-panel text-fg">
        테스트 가격의 카테고리 안 위치
      </h3>
      {price ? (
        <>
          <p className="text-caption text-sub">
            띠는 {categoryName ?? '같은 소분류'} {perUnit(price.amountUnit)}가격의 가운데 50%
            구간입니다. 왼쪽 끝은 25% 값, 오른쪽 끝은 75% 값, 세로선은 중앙값. 적정가가 아니라
            위치만 보여 줍니다.
          </p>
          <PricePlot price={price} />
        </>
      ) : (
        <p data-testid="price-position-unavailable" className="text-caption text-cap">
          {PRICE_POSITION_UNAVAILABLE}
        </p>
      )}
    </section>
  );
}

function PricePlot({ price }: { price: PricePosition }) {
  const { medianPrice, p25Price, p75Price, diffRate, unitPrice, amountUnit } = price;
  const place = placeOf(unitPrice, p25Price, p75Price);
  const testFraction = dotFraction(rangeFraction(unitPrice, p25Price, p75Price));
  const medianFraction = rangeFraction(medianPrice, p25Price, p75Price);
  const diffText = formatSignedPercent(diffRate);
  const testText = `테스트 ${perUnit(amountUnit)}${formatPrice(unitPrice)} (${diffText})`;

  return (
    <>
      <p className="sr-only">테스트 가격은 {PLACE_SPEECH[place]}.</p>
      <div
        data-testid="price-plot"
        className="relative h-27.5 overflow-clip max-xl:overflow-y-visible"
      >
        <div
          data-testid="price-range"
          className="absolute top-10 h-3.5 rounded-full bg-sunk2"
          style={{ left: RANGE_LEFT_PERCENT, width: RANGE_WIDTH_PERCENT }}
        />
        <div
          data-testid="price-median"
          className="absolute top-8 h-7.5 w-0.5 bg-chart-marker"
          style={{ left: plotLeft(medianFraction) }}
        />
        <img
          src={testPriceDot}
          alt=""
          data-testid="price-dot"
          className="absolute top-10 size-3.5 max-w-none -translate-x-1/2"
          style={{ left: plotLeft(testFraction) }}
        />
        <PlotLabel
          anchor={anchorOf(testFraction, 0.2)}
          left={plotLeft(testFraction)}
          slide={plotFraction(testFraction)}
          className={TEST_LABEL_CLASS}
        >
          {testText}
          {PLACE_NOTE[place]}
        </PlotLabel>
        {/* 세로선은 2px 폭이라 가운데는 선 왼쪽 끝보다 1px 오른쪽이다(Figma 117:2197 글자 가운데 243px). */}
        <PlotLabel
          anchor={anchorOf(medianFraction, 0.12)}
          left={`calc(${plotLeft(medianFraction)} + 1px)`}
          className="top-16.5 text-caption text-fg2"
        >
          중앙값 {formatPrice(medianPrice)}
        </PlotLabel>
        <span
          className="absolute top-22 text-caption whitespace-nowrap text-fg2"
          style={{ left: RANGE_LEFT_PERCENT }}
        >
          25% {formatPrice(p25Price)}
        </span>
        <span
          className="absolute top-22 text-caption whitespace-nowrap text-fg2"
          style={{ right: `calc(100% - ${plotLeft(1)})` }}
        >
          75% {formatPrice(p75Price)}
        </span>
      </div>
    </>
  );
}

interface PlotLabelProps {
  anchor: LabelAnchor;
  /** 가운데 맞춤일 때 글자 가운데의 left */
  left: string;
  /** 주면 xl 미만에서 가운데 맞춤 대신 글자 폭의 slide(0~1)만큼 왼쪽으로 민다(0 = 왼쪽 끝 맞춤, 1 = 오른쪽 끝 맞춤). */
  slide?: number;
  className: string;
  children: ReactNode;
}

/** 그림 안 글자. 가운데 맞춤이 그림 밖으로 나가면 가장자리 쪽 끝에 맞춘다. */
function PlotLabel({ anchor, left, slide, className, children }: PlotLabelProps) {
  const isSliding = anchor === 'center' && slide !== undefined;
  return (
    <span
      className={cx(
        'absolute whitespace-nowrap',
        anchor === 'center' && (isSliding ? 'xl:-translate-x-1/2' : '-translate-x-1/2'),
        isSliding && 'max-xl:-translate-x-[calc(var(--label-slide)*100%)]',
        anchor === 'start' && 'left-0',
        anchor === 'end' && 'right-0',
        className,
      )}
      style={anchor === 'center' ? ({ left, '--label-slide': slide } as CSSProperties) : undefined}
    >
      {children}
    </span>
  );
}
