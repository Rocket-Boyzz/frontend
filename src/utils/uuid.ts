/**
 * uuid v4(소문자 8-4-4-4-12)를 만든다(ROC-52).
 * crypto.randomUUID는 보안 출처(HTTPS·localhost)에서만 있다. HTTP로 연 화면에서도 행동 이벤트 id와
 * 주문 Idempotency-Key를 만들 수 있게, 없으면 crypto.getRandomValues로 RFC 9562 규격대로 만든다.
 * crypto 자체가 없으면 예외를 던진다(부르는 쪽이 처리한다).
 */
export function createUuidV4(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // 버전 4(0100)와 variant 10xx 비트를 맞춘다.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
