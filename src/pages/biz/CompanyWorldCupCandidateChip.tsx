import type { CompanyWorldCupCandidate } from '../../api/companyWorldCups';
import { Icon, TabChip } from '../../components/ui';

/** 월드컵 후보 칩. 고른 칩은 체크 아이콘이 붙고, 8개를 다 골랐으면 고르지 않은 칩은 누를 수 없다. */
export function CompanyWorldCupCandidateChip({
  candidate,
  isSelected,
  isDisabled,
  onToggle,
}: {
  candidate: CompanyWorldCupCandidate;
  isSelected: boolean;
  isDisabled: boolean;
  onToggle: (candidate: CompanyWorldCupCandidate) => void;
}) {
  return (
    <TabChip selected={isSelected} disabled={isDisabled} onClick={() => onToggle(candidate)}>
      {/* 고른 상태는 aria-pressed가 알리므로 체크 아이콘은 읽지 않는다(Icon은 장식). */}
      <span className="inline-flex items-center gap-1">
        {isSelected && <Icon name="check" size={14} />}
        {candidate.name}
      </span>
    </TabChip>
  );
}
