import { describe, expect, it } from 'vitest';
import { MOCK_REJECTED_DRAFT_DETAIL } from './companyProductMocks';
import { toResubmitValues } from './productResubmit';
import { MOCK_CATEGORIES } from './productCreateMocks';

describe('ROC-47 반려된 수정본을 재요청 입력칸 값으로 바꾼다', () => {
  const revision = MOCK_REJECTED_DRAFT_DETAIL.latestRevision!;

  it('소분류 id에서 중분류를 찾아 두 분류 칸을 채운다', () => {
    const values = toResubmitValues(revision, MOCK_CATEGORIES.items);

    expect(values).toMatchObject({ midCategoryId: '10', subCategoryId: '102' });
  });

  it('가격·전체 중량은 숫자 문자열이고 키워드는 쉼표로 잇는다', () => {
    const values = toResubmitValues(revision, MOCK_CATEGORIES.items);

    expect(values).toMatchObject({
      name: '저당 초코 그래놀라바',
      price: '2500',
      totalAmount: '40',
      keywords: '그래놀라, 저당',
      unitLabel: '40g · 1개',
      keyFeatures: '당 줄임 / 초코 / 바삭한 식감',
    });
    expect(values.description).toBe('당을 줄인 초코 그래놀라바.\n바삭하게 즐기는 간편 간식입니다.');
  });

  it('전체 중량이 없는 수정본(단위가 생기기 전)은 칸을 비워 다시 입력하게 한다', () => {
    const values = toResubmitValues(
      { ...revision, totalAmount: null, amountUnit: null },
      MOCK_CATEGORIES.items,
    );

    expect(values.totalAmount).toBe('');
  });

  it('분류 목록에 없는 소분류면 분류 칸을 비워 다시 고르게 한다', () => {
    const values = toResubmitValues({ ...revision, categoryId: 999 }, MOCK_CATEGORIES.items);

    expect(values).toMatchObject({ midCategoryId: '', subCategoryId: '' });
  });
});
