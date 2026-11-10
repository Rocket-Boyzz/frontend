import { Link } from 'react-router';
import type { WorldCupCandidate } from '../../api/worldCups';
import { formatPrice } from '../../components/shop/formatPrice';
import { productDetailPath } from '../../components/shop/productPaths';
import { ProductImage } from '../../components/shop/ProductImage';
import { Button, buttonClassName } from '../../components/ui';
import { ROUTES } from '../../routes/paths';
import { WORLD_CUP_MAIN_CLASS, WORLD_CUP_SCREEN_ID } from './worldCupLayout';

export interface WorldCupResultPageProps {
  worldCupTitle: string;
  champion: WorldCupCandidate;
  /** 같은 월드컵을 새 대진으로 다시 한다. */
  onRestart: () => void;
}

/**
 * 신상 월드컵 결과·우승(Figma 173:1626 데스크톱·199:2654 모바일). 우승 상품과 상품 보러 가기·다시 하기·다른 월드컵.
 * 버튼은 데스크톱에서 가로로, 모바일에서 세로로 쌓는다. 하단 안내는 "상품 상세에서 가상 구매도 할 수 있어요."만 둔다
 * (Figma 앞 문장 "고른 결과는 이름 없이 집계돼요"는 선택을 보내지 않는 동안 사실이 아니다, ADR 2026-11-10-worldcup-mock-first).
 */
export function WorldCupResultPage({
  worldCupTitle,
  champion,
  onRestart,
}: WorldCupResultPageProps) {
  return (
    <main data-screen-id={WORLD_CUP_SCREEN_ID} className={WORLD_CUP_MAIN_CLASS}>
      <header className="flex flex-col items-center gap-3.5 text-center xl:gap-1.5">
        <p className="text-body-sm-strong text-fg2 xl:text-body-sm xl:font-normal xl:text-sub">
          {worldCupTitle}
        </p>
        <h1 className="text-h2 text-fg xl:text-h1">이번 우승은 이 상품이에요</h1>
      </header>

      <section
        aria-label="우승 상품"
        className="flex flex-col items-center gap-2.5 rounded-md border-3 border-point bg-surface p-5 text-center xl:mx-auto xl:w-91.5"
      >
        <ProductImage imageUrl={champion.imageUrl} alt="" className="w-full max-w-80" />
        <p className="text-body-sm-strong text-point-ink">
          <span aria-hidden="true">🏆 </span>우승
        </p>
        <h2 className="text-h2 text-fg">{champion.name}</h2>
        <p className="text-body text-sub">
          {champion.unitLabel} · {formatPrice(champion.price)}
        </p>
      </section>

      <div className="flex flex-col gap-2 xl:flex-row xl:items-start xl:justify-center">
        <Link to={productDetailPath(champion.id)} className={buttonClassName({ variant: 'point' })}>
          상품 보러 가기
        </Link>
        <Button onClick={onRestart}>다시 하기</Button>
        <Link to={ROUTES.worldCup.path} className={buttonClassName()}>
          다른 월드컵
        </Link>
      </div>

      <p className="text-center text-caption text-cap">상품 상세에서 가상 구매도 할 수 있어요.</p>
    </main>
  );
}
