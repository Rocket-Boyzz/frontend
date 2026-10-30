import '@testing-library/jest-dom/vitest';
import {
  getVitestCucumberConfiguration,
  setVitestCucumberConfiguration,
} from '@amiceli/vitest-cucumber';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// findBy·waitFor 기본 대기(1초)는 전체 테스트를 병렬로 돌릴 때 앱 라우트를 처음 그리는 테스트가 넘길 때가 있어
// 간헐적으로 실패했다(ROC-34 검토에서 1~2초 측정). 실제로 기다리는 시간은 그대로이고 상한만 3초로 늘린다.
configure({ asyncUtilTimeout: 3000 });

// Vitest 전역(globals)을 켜지 않았으므로 Testing Library의 자동 정리가 동작하지 않는다.
// .feature.spec 파일은 vitest-cucumber가 단계(Given·When·Then)마다 테스트를 따로 돌린다.
// 단계마다 정리하면 앞 단계에서 그린 화면이 사라지므로, 그 파일은 시나리오가 끝날 때(AfterEachScenario) 정리한다.
afterEach((context) => {
  if (context.task.file.name.includes('.feature.spec.')) return;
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

// @todo 시나리오는 아직 구현 전이라 실행에서 뺀다(ADR-024). 지우면 spec에서 구현하지 않은 시나리오로 실패한다.
setVitestCucumberConfiguration({ ...getVitestCucumberConfiguration(), excludeTags: ['todo'] });
