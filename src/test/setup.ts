import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest 전역(globals)을 켜지 않았으므로 Testing Library의 자동 정리가 동작하지 않는다.
afterEach(() => {
  cleanup();
});

// jsdom은 <dialog>의 showModal()·close()를 구현하지 않는다. 열림 상태(open 속성)만 흉내 낸다.
// 배경 비활성(inert)·최상위 레이어 같은 실제 동작은 브라우저에서 확인한다.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}
