import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProductFinalReview, type ProductFinalReviewProps } from './ProductFinalReview';

const PROPS: ProductFinalReviewProps = {
  preview: {
    imageUrl: 'blob:butter-squid',
    categoryPath: '가공식품 > 과자/떡/베이커리 > 스낵',
    name: '버터풍미 오징어채',
    priceText: '4,900원',
    unitLabel: '200g · 1개',
    description: '고소한 버터풍미 오징어채.',
    keywords: ['오징어채', '버터'],
  },
  isRequiredFilled: true,
  hasImage: true,
  productCheck: { result: 'pass', hits: [], checkedAt: '2026-11-02T00:00:00Z' },
  onEdit: () => {},
  onSubmit: () => {},
};

function renderReview(props: Partial<ProductFinalReviewProps> = {}) {
  return render(<ProductFinalReview {...PROPS} {...props} />);
}

function checks() {
  return within(screen.getByRole('list', { name: '진열 요청 전 검사' }));
}

describe('ROC-174 SCR-020 최종 미리보기·기업 확인', () => {
  it('장보기에 보일 상품 페이지를 미리 보이고 핵심 특징·브랜드명은 넣지 않는다', () => {
    renderReview();
    const preview = within(
      screen.getByRole('region', { name: '등록 전 마지막으로 확인해 주세요' }),
    );
    expect(preview.getByText('버터풍미 오징어채')).toBeInTheDocument();
    expect(preview.getByText('4,900원')).toBeInTheDocument();
    expect(preview.getByText('검색 키워드: 오징어채, 버터')).toBeInTheDocument();
  });

  it('검사 3줄이 모두 통과면 통과 문구를 보인다(Figma 51:962)', () => {
    renderReview();
    expect(
      checks()
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['필수 상품 정보 입력', '대표 이미지 확보', '최신 수정본 금지어 검사 통과']);
  });

  it('동의 전에는 진열 요청을 보낼 수 없고 체크하라고 안내한다(Figma 51:1169)', () => {
    const onSubmit = vi.fn();
    renderReview({ onSubmit });
    const submit = screen.getByRole('button', { name: '확정 및 진열 요청' });
    expect(submit).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByText('상품 정보와 테스트 가격 확인에 체크해야 진열 요청을 보낼 수 있어요.'),
    ).toBeInTheDocument();
    fireEvent.click(submit);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('동의하면 승인 단계 안내를 보이고 진열 요청을 보낸다(Figma 51:962)', () => {
    const onSubmit = vi.fn();
    renderReview({ onSubmit });
    fireEvent.click(
      screen.getByRole('checkbox', { name: '상품 정보와 테스트 가격을 확인했어요.' }),
    );
    expect(
      screen.getByText(/운영자가 승인해야 장보기에 진열되고 반응 수집이 시작됩니다\./),
    ).toBeInTheDocument();
    const submit = screen.getByRole('button', { name: '확정 및 진열 요청' });
    expect(submit).not.toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(submit);
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('금지어 검사를 통과하지 못하면 걸린 표현과 수정 안내를 보이고 동의해도 보낼 수 없다(Figma 51:1061)', () => {
    const onSubmit = vi.fn();
    renderReview({
      onSubmit,
      productCheck: {
        result: 'fail',
        hits: [{ text: '비비고', field: 'description', start: 0, end: 3 }],
        checkedAt: '2026-11-02T00:00:00Z',
      },
    });
    expect(checks().getByText('최신 수정본 금지어 검사 미통과')).toBeInTheDocument();
    expect(
      checks().getByText('‘비비고’ 감지 · 수정에서 고친 뒤 다시 검사합니다'),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      '검사를 통과하지 못해 진열 요청을 보낼 수 없어요. ‘← 수정’에서 고치면 입력 내용은 그대로 유지돼요.',
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: '상품 정보와 테스트 가격을 확인했어요.' }),
    );
    const submit = screen.getByRole('button', { name: '확정 및 진열 요청' });
    expect(submit).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(submit);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('금지어 검사 결과가 아직 없으면 그 상태를 안내하고 보낼 수 없다', () => {
    const onSubmit = vi.fn();
    renderReview({ onSubmit, productCheck: null, initialIsAgreed: true });
    expect(checks().getByText('최신 수정본 금지어 검사 전')).toBeInTheDocument();
    expect(
      screen.getByText('금지어 검사 결과가 아직 없어요. 잠시 후 다시 확인해 주세요.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/검사를 통과하지 못해/)).not.toBeInTheDocument();
    const submit = screen.getByRole('button', { name: '확정 및 진열 요청' });
    expect(submit).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(submit);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('필수 정보나 대표 이미지가 없으면 그 줄을 미통과로 보인다', () => {
    renderReview({ isRequiredFilled: false, hasImage: false });
    expect(checks().getByText('필수 상품 정보 미입력')).toBeInTheDocument();
    expect(checks().getByText('대표 이미지 없음')).toBeInTheDocument();
  });

  it('수정을 누르면 알린다', () => {
    const onEdit = vi.fn();
    renderReview({ onEdit });
    fireEvent.click(screen.getByRole('button', { name: '수정' }));
    expect(onEdit).toHaveBeenCalledOnce();
  });
});
