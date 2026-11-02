import { useId } from 'react';
import { formatPrice } from '../../components/shop/formatPrice';
import { ProductImage } from '../../components/shop/ProductImage';
import { Notice } from '../../components/ui';

/** 대분류는 '가공식품' 고정(SCR-019). */
const TOP_CATEGORY_LABEL = '가공식품';

/*
 * 자리표시 문구. Figma 193:3440(빈 상태)·50:537(일부 입력, 가격 미입력) 그대로다.
 * 가격은 모두 비었으면 "테스트 가격", 다른 칸을 채웠는데 가격이 없으면 "테스트 가격 미입력"이다.
 */
const PLACEHOLDER = {
  midCategory: '중분류',
  subCategory: '소분류',
  name: '상품명을 입력해 주세요',
  price: '테스트 가격',
  priceMissing: '테스트 가격 미입력',
  unitLabel: '용량 · 구성',
  description: '상품 설명을 입력하면 여기에 보여요.',
} as const;

const PRIVATE_NOTICE =
  '최종 확정과 운영자 승인 전까지 상품은 공개되지 않아요. 장보기에는 브랜드명 없이 진열돼요.';

export interface ProductDraftPreviewProps {
  /** 대표 이미지 주소(로컬 미리보기 또는 업로드 응답 url). 없으면 자리표시. */
  imageUrl?: string;
  midCategoryName?: string;
  subCategoryName?: string;
  name: string;
  /** 원 단위 정수. 올바른 가격이 아니면 null. */
  price: number | null;
  unitLabel: string;
  description: string;
  keywords: readonly string[];
  /** 모든 입력이 비었는지(가격 자리표시 문구를 고른다). */
  isEmpty: boolean;
}

/**
 * 실시간 미리보기(Figma preview 50:506 · Product Preview 30:82). 입력값을 장보기 상품 페이지 모양으로 바로 보여 준다(FR-019).
 * 브랜드명은 보이지 않고(BR-003), 핵심 특징은 넣지 않는다(Figma에 없음, 소비자 노출 미정).
 * 모바일(53:1419)은 제목이 "미리보기"이고 캡션·비공개 안내가 없다.
 */
export function ProductDraftPreview({
  imageUrl,
  midCategoryName,
  subCategoryName,
  name,
  price,
  unitLabel,
  description,
  keywords,
  isEmpty,
}: ProductDraftPreviewProps) {
  const headingId = useId();
  const categoryPath = [
    TOP_CATEGORY_LABEL,
    midCategoryName || PLACEHOLDER.midCategory,
    subCategoryName || PLACEHOLDER.subCategory,
  ].join(' > ');
  const priceText =
    price !== null ? formatPrice(price) : isEmpty ? PLACEHOLDER.price : PLACEHOLDER.priceMissing;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4 xl:gap-4 xl:p-5"
    >
      <div className="flex items-center gap-2">
        <h2 id={headingId} className="min-w-0 flex-1 text-panel text-fg">
          <span className="max-xl:hidden">실시간 </span>미리보기
        </h2>
        <p className="shrink-0 text-caption text-cap max-xl:hidden">장보기 상품 페이지</p>
      </div>

      <div className="flex flex-col gap-2">
        {/* 공통 ProductImage(1:1, 바탕 bg/sunken). 이미지가 없거나 불러오지 못하면 Figma 193:3489 자리표시를 보인다. */}
        <ProductImage
          imageUrl={imageUrl ?? ''}
          alt="대표 이미지"
          className="w-full"
          placeholder={
            <div className="flex size-full flex-col items-center justify-center gap-2">
              <p className="text-h2 text-fg2">이미지</p>
              <p className="text-caption text-cap">대표 이미지 1:1</p>
            </div>
          }
        />
        <p className="text-caption text-cap">{categoryPath}</p>
        <p className="text-h3 break-words text-fg">{name.trim() || PLACEHOLDER.name}</p>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <p className="text-price text-fg">{priceText}</p>
          <p className="text-caption text-cap">{unitLabel.trim() || PLACEHOLDER.unitLabel}</p>
        </div>
        <div className="flex flex-col gap-1 py-2">
          <p className="text-body-sm-strong text-sub">상품 소개</p>
          <p className="text-body-sm break-words whitespace-pre-line text-fg">
            {description.trim() || PLACEHOLDER.description}
          </p>
        </div>
        {keywords.length > 0 && (
          <p className="text-caption text-cap">검색 키워드: {keywords.join(', ')}</p>
        )}
      </div>

      <Notice className="max-xl:hidden">{PRIVATE_NOTICE}</Notice>
    </section>
  );
}
