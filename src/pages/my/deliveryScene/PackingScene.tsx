/** 상품이 차례로 떨어지는 간격(프로토타입 SCENES[1]: 0·0.5·1초). */
const DROP_DELAY_S = [0, 0.5, 1] as const;

function dropStyle(index: number) {
  return { animationDelay: `${DROP_DELAY_S[index]}s` };
}

/**
 * 상품 담는 중 장면(Figma 681:182). 상품 3개(과일·병·채소)가 바구니에 차례로 떨어져 살짝 튄다(반복).
 * 기본 모습은 Figma 정지 화면처럼 세 상품이 바구니에 담긴 모습이다. 바구니 앞판을 상품 뒤에 그려 상품이 바구니 안에 든 것처럼 보인다.
 */
export function PackingScene() {
  return (
    <svg viewBox="0 0 360 200" className="absolute inset-0 size-full">
      <rect width="360" height="200" className="fill-scene-cream" />
      <ellipse cx="180" cy="188" rx="86" ry="6" opacity="0.08" className="fill-ink" />
      <rect x="120" y="108" width="120" height="70" rx="6" className="fill-scene-amber" />
      <g className="animate-scene-drop" style={dropStyle(0)}>
        <circle cx="148" cy="122" r="16" className="fill-scene-orange" />
        <rect x="146" y="100" width="4" height="9" rx="2" className="fill-scene-green" />
      </g>
      <g className="animate-scene-drop" style={dropStyle(1)}>
        <rect x="168" y="92" width="26" height="44" rx="4" className="fill-primary" />
        <rect x="168" y="92" width="26" height="12" rx="4" className="fill-tint2" />
      </g>
      <g className="animate-scene-drop" style={dropStyle(2)}>
        <circle cx="214" cy="120" r="17" className="fill-scene-leaf" />
        <circle cx="208" cy="114" r="7" className="fill-scene-leaf-light" />
      </g>
      <rect x="112" y="130" width="136" height="54" rx="8" className="fill-point" />
      <rect x="112" y="145" width="136" height="5" className="fill-scene-amber" />
      <rect x="160" y="160" width="40" height="9" rx="4.5" className="fill-point-ink" />
    </svg>
  );
}
