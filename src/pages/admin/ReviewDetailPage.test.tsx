import { fireEvent, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { renderInRouter } from '../../test/renderInRouter';
import { ReviewDetailPage, type ReviewDetailPageProps } from './ReviewDetailPage';
import type { ReviewDetail } from './reviewTypes';

const DETAIL: ReviewDetail = {
  id: 'r1',
  status: 'pending',
  submittedAt: '2026-10-27T01:00:00Z',
  reviewedAt: null,
  reason: null,
  company: { id: 'c1', name: '가온식품' },
  productDraftId: 'd1',
  revision: {
    id: 'v1',
    revisionNo: 1,
    name: '매콤 닭가슴살 컵밥',
    categoryId: 201,
    price: 3900,
    totalAmount: 250,
    amountUnit: 'g',
    unitLabel: '250g · 1개',
    keywords: ['닭가슴살', '컵밥'],
    keyFeatures: '간편 조리 / 닭가슴살 사용 / 매콤한 맛',
    description: '바쁜 하루에도 간편하게 즐기는 한 끼.',
    mainProductImageId: 'i1',
    createdAt: '2026-10-27T00:50:00Z',
  },
  mainProductImage: { id: 'i1', mimeType: 'image/jpeg', byteSize: 1_887_437, url: '' },
  latestProductCheck: { result: 'pass', hits: [], checkedAt: '2026-10-27T00:55:00Z' },
  history: [],
};

function renderDetail(props: Partial<ReviewDetailPageProps> = {}) {
  return renderInRouter(
    <ReviewDetailPage
      detail={DETAIL}
      categoryPath="가공식품 > 간편조리식품 > 컵밥"
      onApprove={() => {}}
      onReject={() => {}}
      {...props}
    />,
  );
}

function reviewItems() {
  return within(screen.getByRole('region', { name: '검토 항목' }));
}

describe('ROC-50 SCR-026 진열 요청 상세 검토', () => {
  it('상품명·상태·기업·요청 시각·요청 구분을 보인다', () => {
    renderDetail();
    expect(
      screen.getByRole('heading', { level: 1, name: '매콤 닭가슴살 컵밥' }),
    ).toBeInTheDocument();
    expect(screen.getByText('승인 대기')).toBeInTheDocument();
    expect(screen.getByText('가온식품 · 요청 2026.10.27 10:00 · 신규 요청')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '진열 요청 목록' })).toHaveAttribute('href', '/admin');
  });

  it('검토 항목에 상품 정보와 핵심 특징·상품 상세 설명·대표 이미지 정보를 보인다', () => {
    renderDetail();
    expect(reviewItems().getByText('가공식품 > 간편조리식품 > 컵밥')).toBeInTheDocument();
    expect(reviewItems().getByText('3,900원')).toBeInTheDocument();
    expect(reviewItems().getByText('250g · 1개 (낱개 상품)')).toBeInTheDocument();
    expect(reviewItems().getByText('간편 조리 / 닭가슴살 사용 / 매콤한 맛')).toBeInTheDocument();
    expect(reviewItems().getByText('바쁜 하루에도 간편하게 즐기는 한 끼.')).toBeInTheDocument();
    expect(reviewItems().getByText('JPG · 1.8MB')).toBeInTheDocument();
  });

  it('장보기에 보일 모습을 보이고 브랜드명(기업명)은 넣지 않는다', () => {
    renderDetail();
    const preview = within(screen.getByRole('region', { name: '장보기에 보일 모습' }));
    expect(preview.getByText('매콤 닭가슴살 컵밥')).toBeInTheDocument();
    expect(preview.getByText('검색 키워드: 닭가슴살, 컵밥')).toBeInTheDocument();
    expect(preview.queryByText(/가온식품/)).not.toBeInTheDocument();
  });

  it('대표 이미지 주소가 없거나 불러오지 못하면 자리표시를 보인다(Figma 143:198)', () => {
    renderDetail();
    const preview = within(screen.getByRole('region', { name: '장보기에 보일 모습' }));
    expect(preview.getByText('대표 이미지 1:1')).toBeInTheDocument();
  });

  it('자동 검사 결과: 금지어가 걸리면 걸린 표현과 칸을 보인다', () => {
    renderDetail({
      detail: {
        ...DETAIL,
        latestProductCheck: {
          result: 'fail',
          hits: [{ text: '비비고', field: 'description', start: 0, end: 3 }],
          checkedAt: '2026-10-27T00:55:00Z',
        },
      },
    });
    const checks = within(screen.getByRole('region', { name: '자동 검사 결과 (최신본 기준)' }));
    expect(checks.getByText('금지어 · 실제 상표명')).toBeInTheDocument();
    expect(checks.getByText('‘비비고’(상품 상세 설명)')).toBeInTheDocument();
  });

  it('필수 정보 검사는 테스트 가격이 100원 이상 정수인지 본다(상품 정보 입력 규칙과 같음)', () => {
    renderDetail({ detail: { ...DETAIL, revision: { ...DETAIL.revision, price: 50 } } });
    expect(screen.getByText('비어 있는 항목: 테스트 가격')).toBeInTheDocument();
  });

  it('자동 검사 기록이 없으면 그렇다고 알린다', () => {
    renderDetail({ detail: { ...DETAIL, latestProductCheck: null } });
    expect(screen.getByText('검사 기록이 없어요. 내용을 직접 확인해 주세요.')).toBeInTheDocument();
  });

  describe('반려', () => {
    it('사유가 비었으면 반려하지 않고, 반려를 누르면 사유 입력을 안내한다(Figma 143:273)', () => {
      const onReject = vi.fn();
      renderDetail({ onReject });
      const reject = screen.getByRole('button', { name: '반려' });
      const field = screen.getByLabelText(/반려 사유/);
      expect(reject).toHaveAttribute('aria-disabled', 'true');
      expect(field).not.toHaveAttribute('aria-invalid');

      fireEvent.click(reject);
      expect(onReject).not.toHaveBeenCalled();
      expect(reject).toHaveAttribute('aria-disabled', 'true');
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveAccessibleDescription(
        expect.stringContaining('반려 사유를 입력해 주세요. 기업 관리자 페이지에 그대로 보여요.'),
      );
    });

    it('사유를 썼다가 모두 지워도 사유 입력을 안내한다', () => {
      renderDetail();
      const field = screen.getByLabelText(/반려 사유/);
      fireEvent.change(field, { target: { value: '효' } });
      fireEvent.change(field, { target: { value: '' } });
      expect(field).toHaveAccessibleDescription(
        expect.stringContaining('반려 사유를 입력해 주세요. 기업 관리자 페이지에 그대로 보여요.'),
      );
    });

    it('사유를 쓰면 앞뒤 공백을 지운 사유로 반려한다', () => {
      const onReject = vi.fn();
      renderDetail({ onReject });
      fireEvent.change(screen.getByLabelText(/반려 사유/), {
        target: { value: '  효능 표현을 빼 주세요.  ' },
      });
      fireEvent.click(screen.getByRole('button', { name: '반려' }));
      expect(onReject).toHaveBeenCalledWith('효능 표현을 빼 주세요.');
    });

    it('500자를 넘으면 반려할 수 없고 제한을 알린다', () => {
      const onReject = vi.fn();
      renderDetail({ onReject });
      fireEvent.change(screen.getByLabelText(/반려 사유/), { target: { value: '가'.repeat(501) } });
      expect(screen.getByText('반려 사유는 500자 이내로 입력해 주세요.')).toBeInTheDocument();
      expect(screen.getByText('501/500자')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '반려' }));
      expect(onReject).not.toHaveBeenCalled();
    });
  });

  describe('승인', () => {
    it('진열 승인을 누르면 확인을 받고, 확인하면 승인한다(Figma 143:380)', () => {
      const onApprove = vi.fn();
      renderDetail({ onApprove });
      fireEvent.click(screen.getByRole('button', { name: '진열 승인' }));
      const dialog = screen.getByRole('dialog', { name: '진열을 승인할까요?' });
      expect(dialog).toHaveTextContent(
        '‘매콤 닭가슴살 컵밥’이 바로 장보기에 진열되고 반응 수집이 시작돼요. 기업 화면 상태도 ‘진열 중’으로 바뀌어요.',
      );
      expect(onApprove).not.toHaveBeenCalled();
      fireEvent.click(within(dialog).getByRole('button', { name: '진열 승인' }));
      expect(onApprove).toHaveBeenCalledOnce();
    });

    it('처리 실패는 오류로 보인다(예: 이미 심사가 끝난 요청)', () => {
      renderDetail({ decisionError: { message: '이미 심사가 끝난 진열 요청입니다.' } });
      expect(screen.getByRole('alert')).toHaveTextContent('이미 심사가 끝난 진열 요청입니다.');
    });
  });

  it('심사가 끝난 요청은 결정 대신 결과와 반려 사유를 보인다', () => {
    renderDetail({
      detail: {
        ...DETAIL,
        status: 'rejected',
        reviewedAt: '2026-10-27T02:00:00Z',
        reason: '효능 표현을 빼 주세요.',
        history: [
          {
            id: 'r0',
            status: 'rejected',
            reason: '이전 사유',
            submittedAt: '2026-10-25T01:00:00Z',
            reviewedAt: '2026-10-25T02:00:00Z',
          },
        ],
      },
    });
    expect(screen.queryByRole('button', { name: '진열 승인' })).not.toBeInTheDocument();
    const result = within(screen.getByRole('region', { name: '검토 결과' }));
    expect(result.getByText('2026.10.27 11:00 처리')).toBeInTheDocument();
    expect(result.getByText('효능 표현을 빼 주세요.')).toBeInTheDocument();
    expect(screen.getByText('가온식품 · 요청 2026.10.27 10:00 · 재요청')).toBeInTheDocument();
  });

  it('ROC-51: 이미 처리된 요청을 다시 불러왔으면 검토 결과 위에 처리 실패 안내를 보인다', () => {
    renderDetail({
      detail: { ...DETAIL, status: 'approved', reviewedAt: '2026-10-27T02:00:00Z' },
      decisionError: { message: '다른 운영자가 먼저 처리한 요청이에요.', requestId: 'req_1' },
    });
    const result = within(screen.getByRole('region', { name: '검토 결과' }));
    expect(result.getByRole('alert')).toHaveTextContent('다른 운영자가 먼저 처리한 요청이에요.');
    expect(result.getByRole('alert')).toHaveTextContent('req_1');
  });

  it('ROC-51: 서버가 거절한 반려 사유 문구는 사유 입력칸에 보이고, 사유를 고치면 지운다', () => {
    renderDetail({
      initialReason: '효능 표현을 빼 주세요.',
      reasonServerError: { message: '반려 사유는 500자 이내로 입력해 주세요.' },
    });
    const field = screen.getByLabelText(/반려 사유/);
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription(/반려 사유는 500자 이내로 입력해 주세요\./);

    fireEvent.change(field, { target: { value: '효능 표현을 빼고 다시 요청해 주세요.' } });
    expect(field).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('불러오는 중·없는 요청·조회 오류를 처리한다', () => {
    const { rerender } = renderDetail({ detail: undefined, isLoading: true });
    expect(screen.getByRole('status')).toHaveTextContent('진열 요청을 불러오는 중');

    rerender(
      <MemoryRouter>
        <ReviewDetailPage isNotFound onApprove={() => {}} onReject={() => {}} />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: '진열 요청을 찾을 수 없어요' }),
    ).toBeInTheDocument();

    const onRetry = vi.fn();
    rerender(
      <MemoryRouter>
        <ReviewDetailPage error={{}} onRetry={onRetry} onApprove={() => {}} onReject={() => {}} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe('ROC-183 테스트 가격 가격 참고(중앙값·25~75% 구간)', () => {
  const STATS = {
    categoryId: 201,
    status: 'ok',
    sampleCount: 12,
    medianPrice: 4200,
    p25Price: 2500,
    p75Price: 6900,
    methodVersion: 'v1-per100-median-iqr',
    amountUnit: 'g',
    computedAt: '2026-10-27T00:00:00Z',
  } as const;

  function priceRow() {
    return reviewItems().getByText('테스트 가격').closest('div') as HTMLElement;
  }

  it('정상이면 Figma 143:221처럼 테스트 가격 옆에 중앙값·차이·25~75% 구간을 보인다', () => {
    renderDetail({ priceReference: { status: 'ok', stats: STATS } });
    expect(within(priceRow()).getByRole('definition')).toHaveTextContent(
      '3,900원 · 같은 소분류 중앙값 4,200원 (−7.1%, 25~75% 2,500~6,900원)',
    );
    expect(priceRow()).not.toHaveTextContent(/평균|참고 범위/);
  });

  it('표본이 모자라면 수치를 만들지 않고 이유를 보인다', () => {
    renderDetail({ priceReference: { status: 'insufficient', sampleCount: 2 } });
    const value = within(priceRow()).getByRole('definition');
    expect(value).toHaveTextContent(
      '3,900원 · 같은 소분류 상품이 2개뿐이라 가격 참고를 계산하지 않았어요',
    );
    expect(value).not.toHaveTextContent('중앙값');
  });

  it('통계가 없으면 없다고 보인다', () => {
    renderDetail({ priceReference: { status: 'not-found' } });
    expect(within(priceRow()).getByRole('definition')).toHaveTextContent(
      '3,900원 · 이 소분류는 아직 가격 참고 정보가 없어요',
    );
  });

  it('불러오는 중이면 가격 참고 자리표시를 보인다', () => {
    renderDetail({ priceReference: { status: 'loading' } });
    expect(within(priceRow()).getByText('3,900원')).toBeInTheDocument();
    expect(within(priceRow()).getByRole('status')).toHaveTextContent('가격 참고를 불러오는 중');
  });

  it('조회에 실패하면 오류·요청 ID와 다시 시도를 보인다', () => {
    const onRetryPriceReference = vi.fn();
    renderDetail({
      priceReference: { status: 'error', error: { requestId: 'req_7f3c21' } },
      onRetryPriceReference,
    });
    const row = within(priceRow());
    expect(row.getByRole('alert')).toHaveTextContent('가격 참고를 불러오지 못했어요.');
    // 요청 ID는 SCR-019 가격 참고 오류(PriceReference)와 같은 <dl> 구조다.
    const alert = within(row.getByRole('alert'));
    expect(alert.getByRole('term')).toHaveTextContent('요청 ID');
    expect(alert.getByRole('definition')).toHaveTextContent('req_7f3c21');
    fireEvent.click(row.getByRole('button', { name: '다시 시도' }));
    expect(onRetryPriceReference).toHaveBeenCalledOnce();
  });
});
