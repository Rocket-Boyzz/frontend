import bagLogo from '../../assets/brand/logo-symbol-filled.png';
import artChips from '../../assets/landing/art-chips.svg';
import artIcecream from '../../assets/landing/art-icecream.svg';
import artMilk from '../../assets/landing/art-milk.svg';
import { cx } from '../../components/ui/classNames';

/*
 * 첫 화면 브랜드 면의 그림(Figma brand art 906:5973, 모바일 906:6504). 보라 면 640×760 위에 쇼핑백 로고와 상품 그림 3개가 놓인다.
 * 모바일 그림은 데스크톱 그림을 폭 390에 맞춘 것(0.609배)이라, 위치·크기를 면 크기에 대한 %로 적어 두 배치가 같은 그림을 쓴다.
 * 상품 그림은 쇼핑백 뒤(먼저 그림)에 있어 아래쪽이 가방에 가려진다. 모션(ROC-334)은 상품이 떨어져 가방에 담기는 것이라
 * 여기는 떨어진 뒤 최종 모습을 그린다. 상품마다 data-art로 구분해 둔다.
 */
const CANVAS_WIDTH = 640;
const CANVAS_HEIGHT = 760;

interface ArtItem {
  name: 'chips' | 'icecream' | 'milk';
  src: string;
  /** 회전 전 그림 크기(px, 640×760 면 기준). SVG 원본 크기다. */
  width: number;
  /** 회전한 그림의 가운데(px, 640×760 면 기준). */
  centerX: number;
  centerY: number;
  height: number;
  rotateClass: string;
}

const ART_ITEMS: readonly ArtItem[] = [
  {
    name: 'chips',
    src: artChips,
    width: 132,
    height: 168,
    centerX: 236.09,
    centerY: 442.32,
    rotateClass: 'rotate-12',
  },
  {
    name: 'icecream',
    src: artIcecream,
    width: 144,
    height: 156,
    centerX: 397.45,
    centerY: 276.74,
    rotateClass: '-rotate-10',
  },
  {
    name: 'milk',
    src: artMilk,
    width: 120,
    height: 168,
    centerX: 275.89,
    centerY: 176.24,
    rotateClass: 'rotate-6',
  },
];

/** 쇼핑백 로고 위치·크기(px, 640×760 면 기준). 662×820 원본을 330×409로 보인다. */
const BAG = { left: 155, top: 330, width: 330, height: 409 } as const;

function percent(value: number, total: number): string {
  return `${(value / total) * 100}%`;
}

interface ShoppingBagArtProps {
  className?: string;
}

/**
 * 640×760 비율 그림 상자. 폭이 정해진 곳에 놓는다(데스크톱 640, 모바일은 면 폭).
 * 꾸밈 그림이라 화면 읽기 프로그램에서는 숨긴다.
 */
export function ShoppingBagArt({ className }: ShoppingBagArtProps) {
  return (
    <div
      aria-hidden="true"
      className={cx('relative aspect-640/760 overflow-hidden bg-primary', className)}
    >
      {ART_ITEMS.map((item) => (
        <span
          key={item.name}
          data-art={item.name}
          className="absolute"
          style={{
            left: percent(item.centerX - item.width / 2, CANVAS_WIDTH),
            top: percent(item.centerY - item.height / 2, CANVAS_HEIGHT),
            width: percent(item.width, CANVAS_WIDTH),
          }}
        >
          <img
            src={item.src}
            alt=""
            width={item.width}
            height={item.height}
            className={cx('block h-auto w-full max-w-none', item.rotateClass)}
          />
        </span>
      ))}
      <img
        src={bagLogo}
        alt=""
        width={BAG.width}
        height={BAG.height}
        data-art="bag"
        className="absolute max-w-none"
        style={{
          left: percent(BAG.left, CANVAS_WIDTH),
          top: percent(BAG.top, CANVAS_HEIGHT),
          width: percent(BAG.width, CANVAS_WIDTH),
        }}
      />
    </div>
  );
}
