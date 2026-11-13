import { useEffect, useState } from 'react';
import { cx } from '../../../components/ui/classNames';
import { DELIVERY_STAGES, type DeliveryStage } from '../deliveryStatus';
import { ArrivedScene } from './ArrivedScene';
import { DepartedScene } from './DepartedScene';
import { OrderedScene } from './OrderedScene';
import { PackingScene } from './PackingScene';
import { ShippingMapScene } from './ShippingMapScene';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/**
 * 새 장면을 올린 뒤 이전 장면을 치우기까지의 시간. 들어오는 효과(닦임 0.7초, 페이드 0.35초)가 끝난 뒤다(프로토타입 drawMix 720ms).
 */
const PREVIOUS_SCENE_KEEP_MS = 720;

interface SceneLayers {
  current: DeliveryStage;
  /** 전환 중 새 장면 아래에 잠깐 남겨 두는 이전 장면. */
  previous: DeliveryStage | null;
}

interface SceneProps {
  stage: DeliveryStage;
  createdAt: string;
  fixedNow?: number;
}

function labelOf(stage: DeliveryStage): string {
  return DELIVERY_STAGES.find((info) => info.stage === stage)?.label ?? '';
}

/** 주문 완료·배송 출발은 모션 그래픽이라 원형으로 닦이며, 나머지(그림 장면·지도)는 페이드로 들어온다. */
function isMotionGraphic(stage: DeliveryStage): boolean {
  return stage === 'ordered' || stage === 'departed';
}

function SceneContent({ stage, createdAt, fixedNow }: SceneProps) {
  switch (stage) {
    case 'ordered':
      return <OrderedScene label={labelOf(stage)} />;
    case 'packing':
      return <PackingScene />;
    case 'departed':
      return <DepartedScene label={labelOf(stage)} />;
    case 'shipping':
      return <ShippingMapScene createdAt={createdAt} fixedNow={fixedNow} />;
    case 'arrived':
      return <ArrivedScene />;
  }
}

function SceneLayer(props: SceneProps) {
  return (
    <div
      data-scene-layer=""
      data-stage={props.stage}
      className={cx(
        'absolute inset-0 overflow-hidden',
        isMotionGraphic(props.stage) ? 'animate-scene-wipe' : 'animate-scene-fade',
      )}
    >
      <SceneContent {...props} />
    </div>
  );
}

/**
 * 주문 카드 가상 배송 장면(ROC-293, Figma Delivery Progress 조합안 681:427, 모션 메모 681:428).
 * 단계마다 장면이 다르다: 주문 완료·배송 출발은 모션 그래픽, 상품 담는 중·도착은 그림 장면, 배송 중은 가상 지도.
 * - 크기: 360×200 비율을 지키며 놓인 칸의 폭만큼 커진다(폭은 OrderCard·DeliveryProgress가 정한다: 모바일은 카드 안쪽 폭,
 *   xl 미만 넓은 카드는 최대 560, xl 이상은 480). 그림은 SVG viewBox, 글자는 장면 폭 기준 컨테이너 단위(scene-title·scene-chip)로 같은 비율로 커진다.
 * - 전환: 새 장면을 이전 장면 위에 올려 닦임·페이드로 덮고, 끝나면 이전 장면을 치운다.
 * - 꾸밈이라 aria-hidden이다. 단계 이름·설명은 장면 아래 문구와 진행 막대가 알린다(live region 없음).
 * - 동작 줄이기 설정이면 장면 안 모든 애니메이션을 꺼서 Figma 정지 화면으로 보이고, 전환 때 이전 장면을 남기지 않는다.
 */
export function DeliveryScene({ stage, createdAt, fixedNow }: SceneProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [layers, setLayers] = useState<SceneLayers>({ current: stage, previous: null });

  // 단계가 바뀐 그 렌더에서 바로 겹침 상태를 만든다(이전 렌더 값으로 상태 조정, effect를 거치지 않는다).
  if (layers.current !== stage) {
    setLayers({ current: stage, previous: reducedMotion ? null : layers.current });
  }

  useEffect(() => {
    if (layers.previous === null) return;
    const timerId = setTimeout(
      () => setLayers((latest) => ({ current: latest.current, previous: null })),
      PREVIOUS_SCENE_KEEP_MS,
    );
    return () => clearTimeout(timerId);
  }, [layers]);

  return (
    <div
      aria-hidden="true"
      data-testid="delivery-scene"
      data-stage={stage}
      className="relative aspect-360/200 w-full overflow-hidden rounded-md @container motion-reduce:[&_*]:animate-none"
    >
      {layers.previous !== null && (
        <SceneLayer
          key={layers.previous}
          stage={layers.previous}
          createdAt={createdAt}
          fixedNow={fixedNow}
        />
      )}
      <SceneLayer
        key={layers.current}
        stage={layers.current}
        createdAt={createdAt}
        fixedNow={fixedNow}
      />
    </div>
  );
}
