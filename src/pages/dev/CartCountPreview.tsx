import { useState } from 'react';
import { ConsumerHeader } from '../../components/consumer/ConsumerHeader';
import { cx } from '../../components/ui/classNames';

const COUNT_BUTTONS = [0, 1, 3, 12, 99] as const;

/**
 * 소비자 헤더 장바구니 아이콘·담기 애니메이션 미리보기(ROC-280). 개수를 직접 바꿔 보며 빈/채움 아이콘 전환과
 * 늘어날 때만 나는 애니메이션을 브라우저에서 확인한다. 실제 장바구니 저장소·이벤트와 연결하지 않는다(개발 서버 전용).
 */
export function CartCountPreview() {
  const [count, setCount] = useState(0);
  return (
    <div data-screen-id="SCR-005">
      <ConsumerHeader cartCount={count} activePath="/" />
      <main className="mx-auto flex max-w-288 flex-col gap-4 px-4 py-8">
        <h1 className="text-h2 text-fg">헤더 장바구니 개수 바꿔 보기</h1>
        <p className="text-body text-sub">현재 {count}개</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="cart-plus"
            onClick={() => setCount((current) => current + 1)}
            className="rounded-md bg-primary px-4 py-2 text-body-strong text-on-primary"
          >
            +1
          </button>
          <button
            type="button"
            data-testid="cart-minus"
            onClick={() => setCount((current) => Math.max(0, current - 1))}
            className="rounded-md bg-sunk px-4 py-2 text-body-strong text-fg"
          >
            -1
          </button>
          {COUNT_BUTTONS.map((value) => (
            <button
              key={value}
              type="button"
              data-testid={`cart-set-${value}`}
              onClick={() => setCount(value)}
              className={cx(
                'rounded-md border border-line px-4 py-2 text-body',
                count === value ? 'bg-tint text-fg' : 'bg-surface text-sub',
              )}
            >
              {value}개로
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
