import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithRoute, TEST_AUTH_STATES } from '../test/renderWithRoute';
import { documentTitleForPath, formatDocumentTitle } from './documentTitle';
import { RouteDocumentTitle } from './RouteDocumentTitle';
import { useDocumentTitle } from './useDocumentTitle';

// TC 시나리오 없음: ROC-273 — 화면마다 문서 제목이 "화면명 · 내일의 장"이고, 상세 화면은 상품 이름 같은 값으로 바뀐다(WCAG 2.4.2)

afterEach(() => {
  document.title = '내일의 장';
});

describe('formatDocumentTitle', () => {
  it('ROC-273: 화면명 뒤에 " · 내일의 장"을 붙이고, 화면명이 없으면 서비스 이름만 쓴다', () => {
    expect(formatDocumentTitle('장보기')).toBe('장보기 · 내일의 장');
    expect(formatDocumentTitle(null)).toBe('내일의 장');
    expect(formatDocumentTitle('  ')).toBe('내일의 장');
  });

  it('ROC-273: 문장형 제목의 끝 마침표는 뺀다', () => {
    expect(formatDocumentTitle('페이지를 찾을 수 없습니다.')).toBe(
      '페이지를 찾을 수 없습니다 · 내일의 장',
    );
  });
});

describe('documentTitleForPath', () => {
  it.each([
    ['/', '내일의 장'],
    ['/login', '소비자 로그인 · 내일의 장'],
    ['/biz', '기업 온보딩 · 내일의 장'],
    ['/biz/login', '기업 로그인 · 내일의 장'],
    ['/shop', '장보기 · 내일의 장'],
    ['/shop/products/abc', '상품 상세 · 내일의 장'],
    ['/worldcup', '상품 월드컵 · 내일의 장'],
    ['/worldcup/abc', '상품 월드컵 대결 · 내일의 장'],
    ['/biz/worldcup', '상품 월드컵 · 내일의 장'],
    ['/admin/requests/1', '진열 요청 상세 · 내일의 장'],
    ['/없는/주소', '내일의 장'],
  ])('ROC-273: %s → %s', (pathname, expected) => {
    expect(documentTitleForPath(pathname)).toBe(expected);
  });
});

function Go({ to }: { to: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate(to)}>
      이동
    </button>
  );
}

function DetailWithName({ name }: { name?: string }) {
  useDocumentTitle(name);
  return <Go to="/shop/products/2" />;
}

describe('RouteDocumentTitle · useDocumentTitle', () => {
  function renderDetail(name?: string) {
    return render(
      <MemoryRouter initialEntries={['/shop/products/1']}>
        <RouteDocumentTitle />
        <Routes>
          <Route path="/shop/products/:productId" element={<DetailWithName name={name} />} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it('ROC-273: 화면이 이름을 주면 라우트 기본 제목 대신 그 이름을 쓴다', () => {
    renderDetail('불맛 마라 비빔면');
    expect(document.title).toBe('불맛 마라 비빔면 · 내일의 장');
  });

  it('ROC-273: 이름을 아직 모르면(불러오는 중) 라우트 기본 제목을 둔다', () => {
    renderDetail(undefined);
    expect(document.title).toBe('상품 상세 · 내일의 장');
  });

  it('ROC-273: 같은 화면에서 주소만 바뀌어도(이름은 그대로) 화면이 준 이름이 남는다', () => {
    renderDetail('불맛 마라 비빔면');
    act(() => screen.getByRole('button', { name: '이동' }).click());
    expect(document.title).toBe('불맛 마라 비빔면 · 내일의 장');
  });
});

describe('앱 화면별 문서 제목', () => {
  it.each([
    ['/', TEST_AUTH_STATES.anonymous, '내일의 장'],
    ['/login', TEST_AUTH_STATES.anonymous, '소비자 로그인 · 내일의 장'],
    ['/privacy', TEST_AUTH_STATES.anonymous, '개인정보 처리방침 · 내일의 장'],
    ['/없는/주소', TEST_AUTH_STATES.anonymous, '페이지를 찾을 수 없습니다 · 내일의 장'],
    ['/biz/admin', TEST_AUTH_STATES.consumerComplete, '권한이 없어요 · 내일의 장'],
  ])('ROC-273: %s 에서 문서 제목은 %j', (path, auth, expected) => {
    renderWithRoute(path, auth);
    expect(document.title).toBe(expected);
  });
});
