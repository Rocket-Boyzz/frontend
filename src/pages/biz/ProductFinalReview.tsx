import { useEffect, useId, useRef, useState } from 'react';
import {
  ProductPagePreview,
  type ProductPagePreviewProps,
} from '../../components/shop/ProductPagePreview';
import { Button, Checkbox, Icon, Notice } from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import type { ProductCheck } from '../../api/productCheck';
import type { LoadError } from '../../components/shop/LoadErrorNotice';

/*
 * 문구는 Figma SCR-020(51:962 기본·51:1061 검사 미통과·51:1169 확인 동의 전·53:1451 모바일)에서 옮겼다.
 * 검사 미통과 안내 끝의 "(AC-06)"은 문서 참조 표기라 화면에서 뺐다.
 */
const AGREE_LABEL = '상품 정보와 테스트 가격을 확인했어요.';
const FAILED_NOTICE =
  '검사를 통과하지 못해 진열 요청을 보낼 수 없어요. ‘← 수정’에서 고치면 입력 내용은 그대로 유지돼요.';
/** 금지어 검사 결과가 아직 없을 때(Figma에 없는 상태). 고칠 것이 아니라 기다릴 일이라 수정 안내와 나눴다. */
const PENDING_NOTICE = '금지어 검사 결과가 아직 없어요. 잠시 후 다시 확인해 주세요.';
const AGREE_NOTICE = '상품 정보와 테스트 가격 확인에 체크해야 진열 요청을 보낼 수 있어요.';
/** 모바일(53:1510)은 뒷문장만 보인다. 뒷문장은 요구사항의 승인 후 진열 안내와 같은 뜻이다. */
const FLOW_NOTICE_LEAD =
  '확정하면 운영자에게 진열 요청이 갑니다. 기업 확인과 운영자 승인은 별개 단계이며, ';
const FLOW_NOTICE_TAIL = '운영자가 승인해야 장보기에 진열되고 반응 수집이 시작됩니다.';

type CheckState = 'pass' | 'fail' | 'pending';

const CHECK_ICON_NAME = {
  pass: 'check',
  fail: 'close',
  pending: 'dash',
} as const;
const CHECK_ICON_COLOR: Record<CheckState, string> = {
  pass: 'text-ok',
  fail: 'text-err',
  pending: 'text-cap',
};
const CHECK_RESULT_LABEL: Record<CheckState, string> = {
  pass: '통과',
  fail: '미통과',
  pending: '검사 전',
};

/** 검사 결과 한 줄(Figma Check Item 29:110). */
function CheckItem({
  state,
  label,
  detail,
}: {
  state: CheckState;
  label: string;
  detail?: string;
}) {
  return (
    <li className="flex flex-col gap-0.5">
      <div className="flex items-center gap-2">
        <Icon
          name={CHECK_ICON_NAME[state]}
          size={16}
          label={CHECK_RESULT_LABEL[state]}
          className={CHECK_ICON_COLOR[state]}
        />
        <span className="text-body-sm text-fg">{label}</span>
      </div>
      {detail && (
        <p className={cx('text-caption', state === 'fail' ? 'text-err' : 'text-cap')}>{detail}</p>
      )}
    </li>
  );
}

function bannedWordItem(check: ProductCheck | null) {
  if (!check) {
    // Figma에 없는 상태. 검사 결과가 아직 없으면 보낼 수 없다.
    return {
      state: 'pending' as const,
      label: '최신 수정본 금지어 검사 전',
    };
  }
  if (check.result === 'pass') {
    return { state: 'pass' as const, label: '최신 수정본 금지어 검사 통과' };
  }
  const words = check.hits.map((hit) => `‘${hit.text}’`).join(', ');
  return {
    state: 'fail' as const,
    label: '최신 수정본 금지어 검사 미통과',
    detail: `${words} 감지 · 수정에서 고친 뒤 다시 검사합니다`,
  };
}

export interface ProductFinalReviewProps {
  /** 장보기에 보일 모습. 검사를 통과한 입력값으로 만든다. */
  preview: ProductPagePreviewProps;
  /** 필수 상품 정보를 모두 넣었는지(입력값 기준). */
  isRequiredFilled: boolean;
  /** 대표 이미지를 서버에 올렸는지. */
  hasImage: boolean;
  /** 최신 수정본 문구 검사. 없으면 검사 전. */
  productCheck: ProductCheck | null;
  /** "← 수정": 입력값을 그대로 둔 채 상품 정보 입력(SCR-019)으로 돌아간다. */
  onEdit: () => void;
  /** "확정 및 진열 요청". 검사 통과·확인 동의일 때만 부른다. */
  onSubmit: () => void;
  /** 진열 요청을 보내는 중. 버튼을 막아 중복 요청을 막는다. */
  isSubmitting?: boolean;
  /** 진열 요청 실패 안내(서버 오류 문구와 요청 ID). 금지어 검사 미통과는 productCheck로 보이므로 여기에 넣지 않는다. */
  submitError?: LoadError;
  /** 상태 미리보기용 처음 동의 값. */
  initialIsAgreed?: boolean;
}

/**
 * SCR-020 최종 미리보기·기업 확인(FR-017·FR-019·AC-06). 장보기에 보일 모습과 진열 요청 전 검사, 기업 확인 동의를 보인다.
 * 확인 동의는 화면에서만 쓰는 조건이고(API 필드 없음), 수정으로 돌아갔다 오면 다시 체크한다.
 */
export function ProductFinalReview({
  preview,
  isRequiredFilled,
  hasImage,
  productCheck,
  onEdit,
  onSubmit,
  isSubmitting = false,
  submitError,
  initialIsAgreed = false,
}: ProductFinalReviewProps) {
  const previewHeadingId = useId();
  const confirmHeadingId = useId();
  const [isAgreed, setIsAgreed] = useState(initialIsAgreed);
  const previewHeadingRef = useRef<HTMLHeadingElement>(null);

  // 같은 주소에서 단계만 바뀌므로, 들어올 때 이 단계 제목으로 포커스를 옮겨 화면 읽기·키보드 사용자에게 알리고 화면도 그 위치로 옮긴다.
  useEffect(() => {
    previewHeadingRef.current?.focus();
  }, []);
  const banned = bannedWordItem(productCheck);
  const hasFailedCheck = !isRequiredFilled || !hasImage || banned.state === 'fail';
  const isCheckPending = !hasFailedCheck && banned.state === 'pending';
  const isChecksPassed = !hasFailedCheck && !isCheckPending;
  const canSubmit = isChecksPassed && isAgreed && !isSubmitting;

  function handleSubmit() {
    if (!canSubmit) return;
    onSubmit();
  }

  return (
    // 모바일은 미리보기 카드 · 확인 카드 · 버튼이 한 열(53:1461), 데스크톱은 두 열(51:1010).
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
      <section
        aria-labelledby={previewHeadingId}
        className="flex min-w-0 flex-col gap-3 rounded-md border border-line bg-surface p-4 xl:flex-1 xl:gap-4 xl:p-5"
      >
        <h2
          id={previewHeadingId}
          ref={previewHeadingRef}
          tabIndex={-1}
          className="text-panel text-fg outline-none xl:text-h3"
        >
          등록 전 마지막으로 확인해 주세요
        </h2>
        <p className="text-body-sm text-sub max-xl:hidden">
          소비자가 장보기에서 보게 될 상품 페이지입니다. 브랜드명 없이 진열됩니다.
        </p>
        <div className="flex justify-center">
          <div className="w-full xl:w-120">
            <ProductPagePreview {...preview} />
          </div>
        </div>
      </section>

      <div className="contents xl:flex xl:w-110 xl:shrink-0 xl:flex-col xl:gap-4 xl:rounded-md xl:border xl:border-line xl:bg-surface xl:p-5">
        <section
          aria-labelledby={confirmHeadingId}
          className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4 xl:contents"
        >
          <h2 id={confirmHeadingId} className="text-panel text-fg xl:text-h3">
            기업 최종 확인
          </h2>
          <p className="text-body-sm text-sub max-xl:hidden">
            상품 정보와 가격, 이미지가 의도한 내용인지 확인해 주세요.
          </p>
          <ul
            aria-label="진열 요청 전 검사"
            className="flex flex-col gap-2 rounded-md bg-sunk p-3 xl:p-3.5"
          >
            <CheckItem
              state={isRequiredFilled ? 'pass' : 'fail'}
              label={isRequiredFilled ? '필수 상품 정보 입력' : '필수 상품 정보 미입력'}
              detail={isRequiredFilled ? undefined : '‘← 수정’에서 비어 있는 칸을 채워 주세요.'}
            />
            <CheckItem
              state={hasImage ? 'pass' : 'fail'}
              label={hasImage ? '대표 이미지 확보' : '대표 이미지 없음'}
              detail={hasImage ? undefined : '‘← 수정’에서 대표 이미지를 올려 주세요.'}
            />
            <CheckItem state={banned.state} label={banned.label} detail={banned.detail} />
          </ul>
          <Checkbox
            label={AGREE_LABEL}
            checked={isAgreed}
            onChange={(event) => setIsAgreed(event.target.checked)}
            disabled={isSubmitting}
          />
          {hasFailedCheck ? (
            <Notice tone="error">{FAILED_NOTICE}</Notice>
          ) : isCheckPending ? (
            <Notice tone="warn">{PENDING_NOTICE}</Notice>
          ) : !isAgreed ? (
            <Notice tone="warn">{AGREE_NOTICE}</Notice>
          ) : (
            <Notice>
              <span className="max-xl:hidden">{FLOW_NOTICE_LEAD}</span>
              {FLOW_NOTICE_TAIL}
            </Notice>
          )}
          {/* Figma에 서버 오류(409 등) 프레임이 없어 공통 Notice(error)로 보인다. */}
          {submitError && (
            <Notice tone="error" requestId={submitError.requestId}>
              {submitError.message}
            </Notice>
          )}
        </section>

        <div className="flex gap-2">
          <Button className="min-w-0 flex-1" onClick={onEdit} aria-disabled={isSubmitting}>
            <span className="inline-flex items-center gap-1">
              <Icon name="back" size={16} />
              수정
            </span>
          </Button>
          {/* 검사 미통과·동의 전에는 Figma Disabled 모양(51:1061·51:1169). 포커스는 남는다(aria-disabled). */}
          <Button
            variant="point"
            className="min-w-0 flex-1"
            aria-disabled={!canSubmit}
            aria-busy={isSubmitting || undefined}
            onClick={handleSubmit}
          >
            {isSubmitting ? '요청하는 중…' : '확정 및 진열 요청'}
          </Button>
        </div>
      </div>
    </div>
  );
}
