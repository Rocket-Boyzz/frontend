import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SelectField, TextareaField, TextField } from './Field';

describe('TextField', () => {
  it('레이블로 입력칸을 찾을 수 있고, 필수 표시는 aria-required로 알린다', () => {
    render(<TextField label="상품명" required />);

    const input = screen.getByRole('textbox', { name: '상품명' });
    expect(input).toHaveAttribute('aria-required', 'true');
    // 브라우저 기본 검증 말풍선을 띄우지 않으려고 native required는 쓰지 않는다.
    expect(input).not.toHaveAttribute('required');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('isInvalid는 문구 없이 오류 상태와 오류 테두리만 보인다', () => {
    render(<TextField label="아이디" helperText="4~20자" isInvalid />);

    const input = screen.getByRole('textbox', { name: '아이디' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveClass('border-err');
    // 오류 문구가 없으므로 도움말은 그대로 보인다.
    expect(input).toHaveAccessibleDescription('4~20자');
  });

  it('오류 문구를 입력칸과 연결하고 오류 상태로 표시한다', () => {
    render(
      <TextField label="상품명" helperText="20자 이내" errorMessage="상품명을 입력해 주세요." />,
    );

    const input = screen.getByRole('textbox', { name: '상품명' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('상품명을 입력해 주세요.');
    // 오류가 있으면 도움말 대신 오류 문구를 보여 준다.
    expect(screen.queryByText('20자 이내')).not.toBeInTheDocument();
  });

  it('보조 설명·도움말·바깥에서 준 설명을 모두 연결한다', () => {
    render(
      <>
        <p id="extra">추가 안내</p>
        <TextField label="가격" hint="선택" helperText="원 단위" aria-describedby="extra" />
      </>,
    );

    expect(screen.getByRole('textbox', { name: '가격' })).toHaveAccessibleDescription(
      '선택 원 단위 추가 안내',
    );
  });

  it('id를 주면 그 id로 레이블을 연결한다', () => {
    render(<TextField id="product-name" label="상품명" />);

    expect(screen.getByRole('textbox', { name: '상품명' })).toHaveAttribute('id', 'product-name');
  });

  it('비활성이면 입력할 수 없다', () => {
    render(<TextField label="상품명" disabled />);

    expect(screen.getByRole('textbox', { name: '상품명' })).toBeDisabled();
  });
});

describe('SelectField', () => {
  it('목록을 레이블과 연결하고 오류를 알린다', () => {
    render(
      <SelectField label="카테고리" errorMessage="카테고리를 선택해 주세요.">
        <option value="">선택</option>
        <option value="snack">과자</option>
      </SelectField>,
    );

    const select = screen.getByRole('combobox', { name: '카테고리' });
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAccessibleDescription('카테고리를 선택해 주세요.');
    expect(screen.getByRole('option', { name: '과자' })).toBeInTheDocument();
  });
});

describe('입력칸 오른쪽 단위(suffix)', () => {
  it('ROC-44: 입력칸 안쪽 오른쪽에 단위를 보이고 입력칸 설명으로 읽힌다', () => {
    render(<TextField label="전체 중량" suffix="g" helperText="묶음이면 합계" />);

    const input = screen.getByRole('textbox', { name: '전체 중량' });
    expect(screen.getByText('g')).toBeInTheDocument();
    // 단위가 겹치는 글자를 가리지 않게 오른쪽 안쪽 여백을 늘린다.
    expect(input).toHaveClass('pr-14');
    expect(input).toHaveAccessibleDescription('묶음이면 합계 g');
  });

  it('ROC-44: suffix가 없으면 오른쪽 여백을 늘리지 않는다', () => {
    render(<TextField label="상품명" />);

    expect(screen.getByRole('textbox', { name: '상품명' })).not.toHaveClass('pr-14');
  });
});

describe('TextareaField', () => {
  it('여러 줄 입력칸을 레이블과 연결하고 오류를 알린다', () => {
    render(<TextareaField label="상품 소개" errorMessage="상품 소개를 입력해 주세요." />);

    const textarea = screen.getByRole('textbox', { name: '상품 소개' });
    expect(textarea.tagName).toBe('TEXTAREA');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(textarea).toHaveAccessibleDescription('상품 소개를 입력해 주세요.');
  });
});

describe('레이블 숨김(isLabelHidden)', () => {
  it('ROC-43: 레이블 줄은 화면에서 숨기고 입력칸 이름으로는 남긴다', () => {
    render(<TextareaField label="상품 상세 설명" isLabelHidden required />);

    const textarea = screen.getByRole('textbox', { name: '상품 상세 설명' });
    expect(textarea).toHaveAttribute('aria-required', 'true');
    expect(screen.getByText('상품 상세 설명').closest('div')).toHaveClass('sr-only');
  });
});

describe('좁은 화면에서만 레이블 숨김(labelHiddenBelow)', () => {
  it('ROC-53: xl 미만에서만 레이블 줄을 화면에서 숨기고 입력칸 이름으로는 남긴다', () => {
    render(
      <SelectField label="기간" labelHiddenBelow="xl">
        <option value="all">전체</option>
      </SelectField>,
    );

    expect(screen.getByRole('combobox', { name: '기간' })).toBeInTheDocument();
    const labelRow = screen.getByText('기간').closest('div');
    expect(labelRow).toHaveClass('max-xl:sr-only');
    expect(labelRow).not.toHaveClass('sr-only');
  });
});
