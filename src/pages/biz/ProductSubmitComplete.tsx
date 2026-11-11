import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ReviewStatusBadge } from '../../components/admin/ReviewStatusBadge';
import { ProductImage } from '../../components/shop/ProductImage';
import { Button, buttonClassName, Icon } from '../../components/ui';
import { ROUTES } from '../../routes/paths';

/** 요구사항 §8 원문(진열 요청 성공 안내). */
const APPROVAL_NOTICE = '운영자 승인 후 장보기에 진열됩니다.';
/**
 * 데스크톱 뒷문장(Figma 171:3467 자리). 모바일(171:3540)에는 없다.
 * MVP에 알림 기능이 없어 Figma의 "…와 알림으로 알려 드려요"에서 알림을 뺐다(사용자 결정).
 */
const RESULT_NOTICE = ' 결과는 관리자 페이지에서 확인할 수 있어요.';

export interface SubmittedProductSummary {
  imageUrl: string;
  name: string;
  /** "식품 > 중분류 > 소분류 · 4,900원 · 200g · 1개" */
  metaText: string;
}

export interface ProductSubmitCompleteProps {
  summary: SubmittedProductSummary;
  /** "새 상품 만들기": 입력·이미지를 비운 상품 정보 입력(SCR-019)으로 돌아간다(바로 만들기 경로). */
  onNewProduct: () => void;
}

/**
 * SCR-021 진열 요청 완료(Figma 171:3376·모바일 171:3525). 접수와 승인 대기 상태를 확인하고,
 * 관리자 페이지(SCR-016)에서 상태를 보거나 새 상품을 만든다. 요청 상품의 진열 상태는 승인 대기(pending)다.
 */
export function ProductSubmitComplete({ summary, onNewProduct }: ProductSubmitCompleteProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 같은 주소에서 단계만 바뀌므로, 들어올 때 완료 제목으로 포커스를 옮겨 알린다.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section className="flex flex-col items-center gap-3 rounded-md border border-line bg-surface px-5 py-8 text-center xl:gap-3.5 xl:px-10 xl:py-12">
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full bg-ok-tint text-ok xl:size-14"
      >
        <Icon name="check" className="size-4.5 xl:size-5.5" />
      </span>
      <h2 ref={headingRef} tabIndex={-1} className="text-h2 text-fg outline-none xl:text-h1">
        진열 요청을 보냈어요
      </h2>
      <p className="text-body-sm text-sub xl:text-body">
        {APPROVAL_NOTICE}
        <span className="max-xl:hidden">{RESULT_NOTICE}</span>
      </p>

      {/*
        요청 상품 요약(Figma 171:3468). 대표 이미지는 공통 ProductImage S(64px), 상태는 공통 배지.
        글 칸이 112px(min-w-28)보다 좁아지는 320에서는 배지가 아래 줄로 내려가 이름이 글자 몇 개만 남지 않게 한다(ROC-274). 390 이상은 Figma처럼 한 줄이다.
      */}
      <div className="flex w-full flex-wrap items-center gap-3.5 rounded-md bg-sunk p-4 text-left xl:w-140">
        <ProductImage imageUrl={summary.imageUrl} alt="" size="S" className="w-16 shrink-0" />
        <div className="flex min-w-28 flex-1 flex-col gap-0.5">
          {/* 긴 이름은 두 줄까지 보이고, 그보다 길면 말줄임이다. 전체 이름은 title로 볼 수 있다(ROC-274). */}
          <p title={summary.name} className="line-clamp-2 text-body-strong wrap-anywhere text-fg">
            {summary.name}
          </p>
          <p className="truncate text-caption text-sub">{summary.metaText}</p>
        </div>
        <ReviewStatusBadge status="pending" />
      </div>

      {/*
        모바일(171:3525)은 새 상품 만들기가 위, 데스크톱(171:3476)은 상태 보기가 왼쪽이다.
        DOM(포커스) 순서는 데스크톱에서 보이는 순서(상태 보기 → 새 상품 만들기)로 두고, 모바일은 세로를 거꾸로 쌓아 모양을 맞춘다.
        모바일에서는 보이는 순서와 포커스 순서가 반대다(데스크톱·모바일 DOM을 하나로 맞출 수 없어 데스크톱을 택했다, ROC-273).
      */}
      <div className="flex w-full flex-col-reverse gap-3 xl:w-auto xl:flex-row xl:gap-2">
        <Link
          to={ROUTES.bizAdmin.path}
          className={buttonClassName({ variant: 'default', className: 'w-full xl:w-auto' })}
        >
          관리자 페이지에서 상태 보기
        </Link>
        <Button variant="point" className="w-full xl:w-auto" onClick={onNewProduct}>
          새 상품 만들기
        </Button>
      </div>
    </section>
  );
}
