import { Link } from 'react-router';
import type { VirtualOrderItem } from '../../api/virtualOrders';
import { formatPrice } from '../../components/shop/formatPrice';
import { productDetailPath } from '../../components/shop/productPaths';
import { ProductImage } from '../../components/shop/ProductImage';
import { Icon } from '../../components/ui';
import { cx, FOCUS_RING } from '../../components/ui/classNames';
import { formatOrderItemUnit } from './orderFormat';

/**
 * 줄 전체가 눌리는 자리. 아래 여백이 위(12px)보다 1px 작은 것은 li의 아래 테두리 1px을 더해 줄 높이를 시안(64 + 12 + 12 = 88)과 같게 하려는 것이다.
 * 안쪽 여백 8px만큼 hover·초점 표시를 바깥으로 넓히되(-mx-2, 폭 +1rem) 글자·이미지 위치는 그대로 둔다.
 * hover는 흰 바탕 조작 요소 규칙(bg/sunken). Figma에 hover·눌림·초점 변형이 없어 기존 규칙(FOCUS_RING)으로 보완했다.
 */
const ROW_CLASS = cx(
  '-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 pt-3 pb-2.75 text-left hover:bg-sunk',
  FOCUS_RING,
);

interface OrderItemRowProps {
  item: VirtualOrderItem;
  /** 내려간 상품 줄을 눌렀을 때. 이동하지 않고 안내(Toast)를 띄우는 것은 부르는 쪽이 한다. */
  onUnavailable: () => void;
}

/** 줄 안 내용: 이미지 64 · 이름과 "개당 가격 × 수량" · 소계 · 화살표(꾸밈). Figma Order Item Row(751:165). */
function RowContent({ item }: { item: VirtualOrderItem }) {
  return (
    <>
      {/* 이름이 옆에 있어 이미지는 장식이다. imageUrl이 null이거나 불러오지 못하면 ProductImage가 대체 이미지(바탕만)를 그린다. */}
      <ProductImage
        as="span"
        imageUrl={item.imageUrl ?? ''}
        alt=""
        size="S"
        className="w-16 shrink-0"
      />
      {/* 링크·버튼 안이라 phrasing content(span)만 쓰고 block·flex로 배치한다. */}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body block break-words text-fg">{item.productName}</span>
        <span className="text-caption block text-cap">{formatOrderItemUnit(item)}</span>
      </span>
      {/* 소계(개당 가격 × 수량). 기존 품목 줄의 금액과 같은 값이다(orderFormat.formatOrderItemLine). 폭 72(w-18) 오른쪽 정렬은 Figma 751:165이고, 큰 금액은 min-w로 넘치지 않고 늘어난다. */}
      <span className="text-body-strong block min-w-18 shrink-0 text-right whitespace-nowrap text-fg">
        {formatPrice(item.presentedPrice * item.quantity)}
      </span>
      <Icon name="next" size={16} className="shrink-0 text-cap" />
    </>
  );
}

/**
 * 주문 카드 배송 완료 모습의 상품 한 줄(ROC-296, 공통 ADR-071 결정 5~7·9, Figma Order Item Row 751:165).
 * 줄 전체가 하나의 링크다. 키보드(Tab·Enter)도 줄 단위로 움직이고, 화살표는 꾸밈(aria-hidden)이라 화살표만 누르는 구조가 아니다.
 * 진열 중이면 상품 상세(ROUTES.shopProduct)로 가고, 내려간 상품(productStatus 'hidden')은 이동하지 않고 줄 전체가 버튼이라 눌러서 안내를 부른다.
 * 내려간 상품도 이미지·이름·가격·수량은 그대로 보인다. 브랜드·회사명은 넣지 않는다(BR-003).
 */
export function OrderItemRow({ item, onUnavailable }: OrderItemRowProps) {
  return (
    <li className="border-b border-line3">
      {item.productStatus === 'hidden' ? (
        <button type="button" className={ROW_CLASS} onClick={onUnavailable}>
          <RowContent item={item} />
        </button>
      ) : (
        <Link to={productDetailPath(item.productId)} className={ROW_CLASS}>
          <RowContent item={item} />
        </Link>
      )}
    </li>
  );
}
