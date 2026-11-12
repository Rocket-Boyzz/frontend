import { describe, expect, it } from 'vitest';
import {
  buildImageGenerationRequest,
  IMAGE_INPUT_LIMITS,
  imageGenerationInputIssue,
  imageInputSignature,
} from './imageGenerationForm';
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

describe('ROC-306 AI 서버 입력 상한(ai ADR: 앞뒤 공백을 뺀 길이, 넘으면 AI가 400 INVALID_INPUT)', () => {
  it('상한은 상품명 50자, 핵심 특징 500자, 키워드 10개 × 20자다', () => {
    expect(IMAGE_INPUT_LIMITS).toEqual({
      name: 50,
      keyFeatures: 500,
      keywordCount: 10,
      keywordLength: 20,
    });
  });

  it('상한 안이면 문제가 없다(경계값 포함, 앞뒤 공백은 세지 않는다)', () => {
    const values = {
      ...FILLED,
      name: ' ' + '가'.repeat(50) + ' ',
      keyFeatures: '나'.repeat(500),
      keywords: Array.from({ length: 10 }, (_, index) => '키'.repeat(19) + index).join(', '),
    };

    expect(imageGenerationInputIssue(values)).toBeNull();
    expect(buildImageGenerationRequest(values, GROUP_ID)).not.toBeNull();
  });

  it.each([
    ['상품명이 51자', { name: '가'.repeat(51) }, 'name-too-long'],
    ['핵심 특징이 501자', { keyFeatures: '나'.repeat(501) }, 'key-features-too-long'],
    ['키워드가 11개', { keywords: '가,나,다,라,마,바,사,아,자,차,카' }, 'keywords-too-many'],
    ['키워드 하나가 21자', { keywords: '오징어채, ' + '키'.repeat(21) }, 'keyword-too-long'],
  ])('%s이면 요청을 만들지 않고 %s 문제로 알린다', (_name, patch, issue) => {
    const values = { ...FILLED, ...patch };

    expect(imageGenerationInputIssue(values)).toBe(issue);
    expect(buildImageGenerationRequest(values, GROUP_ID)).toBeNull();
  });

  it('이모지는 한 글자로 센다(AI 서버가 코드 포인트로 센다)', () => {
    const values = { ...FILLED, name: '🍤'.repeat(50) };

    expect(imageGenerationInputIssue(values)).toBeNull();
  });

  it('필수 칸이 비면 길이보다 필수 문제를 먼저 알린다', () => {
    expect(imageGenerationInputIssue({ ...FILLED, name: '', keyFeatures: '나'.repeat(501) })).toBe(
      'required',
    );
  });
});
