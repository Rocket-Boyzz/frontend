import { type FormEvent, useId, useState } from 'react';
import {
  WORLD_CUP_CANDIDATE_COUNT,
  WORLD_CUP_DESCRIPTION_MAX_LENGTH,
  WORLD_CUP_TITLE_MAX_LENGTH,
} from '../../api/companyWorldCupRules';
import type {
  CompanyWorldCupCandidate,
  CompanyWorldCupCandidateKind,
} from '../../api/companyWorldCups';
import { type LoadError, LoadErrorNotice } from '../../components/shop/LoadErrorNotice';
import {
  Button,
  Icon,
  Notice,
  Skeleton,
  SkeletonGroup,
  TabChip,
  TextField,
} from '../../components/ui';
import { cx } from '../../components/ui/classNames';
import {
  describeLength,
  findWorldCupFormIssue,
  formatSelectionLabel,
  summarizeSelection,
  toggleCandidate,
  WORLD_CUP_FORM_ISSUE_MESSAGE,
} from './companyWorldCupForm';
import type { CreateWorldCup } from './companyWorldCupTypes';

/** 패널 틀(Figma panel · 월드컵 만들기 174:4943): 흰 바탕, border/subtle, radius/md, 안쪽 20, 간격 14. */
const PANEL_CLASS =
  'flex flex-col gap-3.5 rounded-md border border-line bg-surface p-5 xl:w-150 xl:shrink-0';

const CREATE_FAILED_MESSAGE = '월드컵을 등록하지 못했어요. 잠시 후 다시 시도해 주세요.';

/*
 * 안내 문구(Figma 174:4973). 후보는 8개 고정이라 "8개 이상"을 "8개예요"로 바꾸고, 첫 판 대결 안내("첫 판은 우리 회사 상품과 기존 상품을
 * 맞붙여요")는 지웠다(공통 ADR-070).
 */
const GUIDE_MESSAGE = `후보는 ${WORLD_CUP_CANDIDATE_COUNT}개예요. 진열 중인 우리 회사 상품만 넣을 수 있어요.`;
const NO_OWN_MESSAGE =
  '진열 중인 우리 회사 상품이 없어요. 진열 요청이 승인되어 진열되면 월드컵에 넣을 수 있어요.';
const NO_EXISTING_MESSAGE = '월드컵에 넣을 수 있는 기존 상품이 없어요.';

const GROUPS: ReadonlyArray<{
  kind: CompanyWorldCupCandidateKind;
  title: string;
  emptyMessage: string;
}> = [
  { kind: 'own', title: '우리 회사 상품 (진열 중)', emptyMessage: NO_OWN_MESSAGE },
  { kind: 'existing', title: '기존 상품', emptyMessage: NO_EXISTING_MESSAGE },
];

export interface CompanyWorldCupCreatePanelProps {
  /** 월드컵에 넣을 수 있는 상품. 불러오는 중이거나 실패했으면 비어 있다. */
  candidates: readonly CompanyWorldCupCandidate[];
  isLoading: boolean;
  error?: LoadError;
  onRetry?: () => void;
  onCreate: CreateWorldCup;
}

function CandidateSkeleton() {
  return (
    <SkeletonGroup label="후보 상품을 불러오는 중" className="flex flex-col gap-3.5">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-4 w-1/4" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-4 w-1/3" />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-28 rounded-pill" />
        <Skeleton className="h-9 w-32 rounded-pill" />
        <Skeleton className="h-9 w-24 rounded-pill" />
      </div>
      <Skeleton className="h-12 w-full" />
    </SkeletonGroup>
  );
}

function CandidateChip({
  candidate,
  isSelected,
  isDisabled,
  onToggle,
}: {
  candidate: CompanyWorldCupCandidate;
  isSelected: boolean;
  isDisabled: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <TabChip selected={isSelected} disabled={isDisabled} onClick={() => onToggle(candidate.id)}>
      {/* 고른 상태는 aria-pressed가 알리므로 체크 아이콘은 읽지 않는다(Icon은 장식). */}
      <span className="inline-flex items-center gap-1">
        {isSelected && <Icon name="check" size={14} />}
        {candidate.name}
      </span>
    </TabChip>
  );
}

/**
 * 월드컵 만들기 폼(Figma panel · 월드컵 만들기 174:4943). 후보를 다 골랐는지는 고른 id에서 구하고, 등록하면 폼을 비운다.
 * 후보는 정확히 8개이다(8개를 고르면 나머지는 눌러도 고를 수 없다). 제목 30자·소개 40자는 카드에 2줄까지 보이는 길이로, 입력은 자르지 않고
 * (한글 조합이 끊기지 않게) 넘으면 입력칸을 오류 상태로 바꾸고 "카드에 2줄까지 보여요. n자를 줄여 주세요."를 보인 채 등록을 막는다.
 * 글자 수 표시와 오류 상태는 Figma 174:4933·731:6376이다(공통 Field의 helperText·Error 변형).
 * 등록을 막는 이유(후보 8개 아님·우리 회사 상품 없음·제목 없음)는 요약 줄에 하나만 보이고, 등록 버튼은 aria-disabled로 포커스를 남긴 채 누를 수 없다.
 */
function CreateForm({
  candidates,
  onCreate,
}: Pick<CompanyWorldCupCreatePanelProps, 'candidates' | 'onCreate'>) {
  const summaryId = useId();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<LoadError | undefined>();

  const summary = summarizeSelection(candidates, selectedIds);
  const issue = findWorldCupFormIssue(title, summary, description);
  const titleGuide = describeLength(title, WORLD_CUP_TITLE_MAX_LENGTH);
  const descriptionGuide = describeLength(description, WORLD_CUP_DESCRIPTION_MAX_LENGTH);
  const isFull = summary.total >= WORLD_CUP_CANDIDATE_COUNT;
  const cannotSubmit = issue !== undefined || isSubmitting;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cannotSubmit) return;
    setIsSubmitting(true);
    setSubmitError(undefined);
    try {
      const outcome = await onCreate({
        title: title.trim(),
        description: description.trim(),
        // 다시 받은 후보에서 사라진 상품은 빼고 보낸다(요약의 고른 수와 같은 기준).
        candidateIds: selectedIds.filter((id) =>
          candidates.some((candidate) => candidate.id === id),
        ),
      });
      if (outcome.status === 'failed') {
        setSubmitError(outcome.error);
        return;
      }
      setTitle('');
      setDescription('');
      setSelectedIds([]);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleToggle(id: string) {
    setSelectedIds((current) => toggleCandidate(current, id));
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate className="contents">
      <TextField
        label="제목"
        required
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        helperText={titleGuide.helperText}
        errorMessage={titleGuide.errorMessage}
      />
      <TextField
        label="소개 (선택)"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        helperText={descriptionGuide.helperText}
        errorMessage={descriptionGuide.errorMessage}
      />
      {GROUPS.map(({ kind, title: groupTitle, emptyMessage }) => {
        const group = candidates.filter((candidate) => candidate.kind === kind);
        const selectedCount = kind === 'own' ? summary.ownCount : summary.existingCount;
        return (
          <div key={kind} className="flex flex-col gap-2">
            <div className="flex items-start justify-between">
              <p className="text-body-sm-strong text-fg">{groupTitle}</p>
              {group.length > 0 && <p className="text-caption text-sub">{selectedCount}개 선택</p>}
            </div>
            {group.length === 0 ? (
              <p className="text-body-sm text-sub">{emptyMessage}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {group.map((candidate) => {
                  const isSelected = selectedIds.includes(candidate.id);
                  return (
                    <CandidateChip
                      key={candidate.id}
                      candidate={candidate}
                      isSelected={isSelected}
                      isDisabled={isFull && !isSelected}
                      onToggle={handleToggle}
                    />
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      {/* 고를 때마다 선택 수가 바뀌므로 status로 알린다. 오른쪽은 막는 이유가 있으면 그 안내, 없으면 대진 이름이다. */}
      <div
        id={summaryId}
        role="status"
        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-sm bg-tint px-3 py-2.5 text-body-sm-strong"
      >
        {/* 좁은 화면(모바일 Figma 프레임 없음)에서 두 문구가 한 줄에 안 들어가면 안내가 아래 줄 오른쪽으로 내려간다. */}
        <span className="text-fg">{formatSelectionLabel(summary)}</span>
        <span className={cx('ml-auto text-right', issue ? 'text-sub' : 'text-primary-ink')}>
          {issue ? WORLD_CUP_FORM_ISSUE_MESSAGE[issue] : `${WORLD_CUP_CANDIDATE_COUNT}강 대진 생성`}
        </span>
      </div>
      <p className="text-caption text-cap">{GUIDE_MESSAGE}</p>
      {submitError && (
        <Notice tone="error" requestId={submitError.requestId}>
          {submitError.message || CREATE_FAILED_MESSAGE}
        </Notice>
      )}
      <Button
        type="submit"
        variant="point"
        className="w-full"
        aria-disabled={cannotSubmit || undefined}
        aria-busy={isSubmitting || undefined}
        aria-describedby={summaryId}
      >
        {isSubmitting ? '등록하는 중…' : '등록하기'}
      </Button>
    </form>
  );
}

/**
 * 월드컵 만들기 패널(Figma 174:4943). 후보를 불러오는 중·불러오지 못함은 폼 대신 보인다(Figma에 없어 공통 Skeleton·LoadErrorNotice로 만들었다).
 * 후보 8개 고정·제목·소개 길이는 공통 ADR-070, 나머지 규칙은 서버가 같게 지킨다(api/companyWorldCups.ts).
 */
export function CompanyWorldCupCreatePanel({
  candidates,
  isLoading,
  error,
  onRetry,
  onCreate,
}: CompanyWorldCupCreatePanelProps) {
  const titleId = useId();

  function renderBody() {
    if (error) {
      return (
        <LoadErrorNotice
          error={{ title: '후보 상품을 불러오지 못했어요', ...error }}
          onRetry={onRetry}
        />
      );
    }
    if (isLoading) return <CandidateSkeleton />;
    return <CreateForm candidates={candidates} onCreate={onCreate} />;
  }

  return (
    <section aria-labelledby={titleId} className={PANEL_CLASS}>
      <h2 id={titleId} className="text-panel text-fg">
        우리 회사 월드컵 만들기
      </h2>
      {renderBody()}
    </section>
  );
}
