import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, render, screen } from '@testing-library/react';
import { expect } from 'vitest';

const feature = await loadFeature('./example.feature');

describeFeature(feature, ({ AfterEachScenario, Scenario }) => {
  AfterEachScenario(() => {
    cleanup();
  });

  Scenario('화면에 문구를 그린다', ({ Given, When, Then }) => {
    Given('빈 화면이 준비돼 있고', () => {
      expect(document.body).toBeEmptyDOMElement();
    });
    When('안녕하세요 문구를 화면에 그리면', () => {
      render(<p>안녕하세요</p>);
    });
    Then('화면에 안녕하세요가 보인다', () => {
      expect(screen.getByText('안녕하세요')).toBeInTheDocument();
    });
  });
});
