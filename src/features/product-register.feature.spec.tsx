import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup } from '@testing-library/react';
import { test } from 'vitest';

const feature = await loadFeature('./product-register.feature');

// 시나리오가 모두 @todo면 describeFeature가 빈 묶음을 만들어 Vitest가 실패한다.
// @todo가 빠진 시나리오가 하나라도 생기면 describeFeature를 실행하고, 이 파일에 구현하지 않았으면 red가 된다.
if (feature.scenarii.every((scenario) => scenario.tags.has('todo'))) {
  test.todo(`${feature.name}: 모든 시나리오가 @todo`);
} else {
  describeFeature(feature, ({ AfterEachScenario }) => {
    AfterEachScenario(() => {
      cleanup();
    });
  });
}
