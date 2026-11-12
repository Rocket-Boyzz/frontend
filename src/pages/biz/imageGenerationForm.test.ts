import { describe, expect, it } from 'vitest';
import { buildImageGenerationRequest, imageInputSignature } from './imageGenerationForm';
import { EMPTY_PRODUCT_CREATE_VALUES, type ProductCreateValues } from './productCreateForm';

const GROUP_ID = '3f2b6c1e-0000-4000-8000-000000000001';

const FILLED: ProductCreateValues = {
  ...EMPTY_PRODUCT_CREATE_VALUES,
  name: ' 버터풍미 오징어채 ',
  midCategoryId: '10',
  subCategoryId: '101',
  keyFeatures: ' 버터 풍미 / 부드러운 식감 ',
  keywords: '오징어채, 버터, ',
};

describe('ROC-306 대표 이미지 생성 요청 만들기', () => {
  it('상품명·소분류·핵심 특징·키워드를 다듬어 그룹 id와 함께 만든다', () => {
    expect(buildImageGenerationRequest(FILLED, GROUP_ID)).toEqual({
      generationGroupId: GROUP_ID,
      name: '버터풍미 오징어채',
      categoryId: 101,
      keyFeatures: '버터 풍미 / 부드러운 식감',
      keywords: ['오징어채', '버터'],
    });
  });

  it('키워드가 비어 있으면 keywords를 넣지 않는다', () => {
    const request = buildImageGenerationRequest({ ...FILLED, keywords: ' , ' }, GROUP_ID);

    expect(request).not.toHaveProperty('keywords');
  });

  it.each([
    ['상품명', { name: '   ' }],
    ['소분류', { subCategoryId: '' }],
    ['핵심 특징', { keyFeatures: '' }],
  ])('%s이 비어 있으면 요청을 만들지 않는다', (_name, patch) => {
    expect(buildImageGenerationRequest({ ...FILLED, ...patch }, GROUP_ID)).toBeNull();
  });

  it('가격·용량·설명이 비어 있어도 만든다(이미지에 쓰지 않는다)', () => {
    const request = buildImageGenerationRequest(
      { ...FILLED, price: '', unitLabel: '', totalAmount: '', description: '' },
      GROUP_ID,
    );

    expect(request).not.toBeNull();
  });
});

describe('ROC-306 입력 비교값', () => {
  it('같은 입력이면 같고, 특징·키워드를 고치면 달라진다', () => {
    const base = buildImageGenerationRequest(FILLED, GROUP_ID);
    const same = buildImageGenerationRequest({ ...FILLED, name: '버터풍미 오징어채' }, GROUP_ID);
    const changed = buildImageGenerationRequest(
      { ...FILLED, keyFeatures: '매콤한 트러플 소스' },
      GROUP_ID,
    );
    const keywordChanged = buildImageGenerationRequest(
      { ...FILLED, keywords: '오징어채' },
      GROUP_ID,
    );
    if (!base || !same || !changed || !keywordChanged) throw new Error('요청을 만들지 못했습니다.');

    expect(imageInputSignature(same)).toBe(imageInputSignature(base));
    expect(imageInputSignature(changed)).not.toBe(imageInputSignature(base));
    expect(imageInputSignature(keywordChanged)).not.toBe(imageInputSignature(base));
  });

  it('그룹 id는 비교에 넣지 않는다', () => {
    const a = buildImageGenerationRequest(FILLED, GROUP_ID);
    const b = buildImageGenerationRequest(FILLED, 'other-group');
    if (!a || !b) throw new Error('요청을 만들지 못했습니다.');

    expect(imageInputSignature(a)).toBe(imageInputSignature(b));
  });
});
