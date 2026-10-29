import type { LoadError } from '../shop/LoadErrorNotice';
import { Notice, SelectTileGroup, type SelectTileOption } from '../ui';
import { AGE_GROUPS, type AgeGroup, GENDER_LABEL, GENDERS, type Gender } from './consumerProfile';

/**
 * 프로필 저장 요청 실패. 공통 오류 형식(api-convention)의 error.message·error.requestId를 그대로 옮긴다.
 * 값이 있으면 오류 상태다(message가 없어도 오류다). 예: 서버가 PROFILE_REQUIRED로 거절했을 때.
 */
export type ProfileRequestError = LoadError;

/** 서버 오류 message가 없을 때 보여 줄 저장 실패 문구. Figma에 오류 프레임이 없어 정했다. */
export const DEFAULT_PROFILE_SAVE_ERROR = '저장하지 못했어요. 잠시 후 다시 시도해 주세요.';

/** 미선택 안내(Figma SCR-004 미선택 181:1922·181:1930). */
const MISSING_HINT = { ageGroup: '연령대를 골라 주세요.', gender: '성별을 골라 주세요.' } as const;

const AGE_GROUP_OPTIONS: readonly SelectTileOption<AgeGroup>[] = AGE_GROUPS.map((ageGroup) => ({
  value: ageGroup,
  label: ageGroup,
}));

const GENDER_OPTIONS: readonly SelectTileOption<Gender>[] = GENDERS.map((gender) => ({
  value: gender,
  label: GENDER_LABEL[gender],
}));

export interface ConsumerProfileFieldsProps {
  ageGroup: AgeGroup | null;
  gender: Gender | null;
  onAgeGroupChange: (ageGroup: AgeGroup) => void;
  onGenderChange: (gender: Gender) => void;
  /** 저장 요청 중이면 타일을 고를 수 없게 한다. */
  disabled?: boolean;
}

/**
 * 연령대(5구간, 한 줄 3개)·성별(한 줄 2개) 선택 타일. 추가 정보 입력과 내 정보 수정에서 같이 쓴다.
 * 고르지 않은 항목은 아래에 안내를 띄운다(Figma 미선택 181:1871). 연령대·성별 말고 다른 입력은 두지 않는다(NFR-007·ADR-018).
 */
export function ConsumerProfileFields({
  ageGroup,
  gender,
  onAgeGroupChange,
  onGenderChange,
  disabled = false,
}: ConsumerProfileFieldsProps) {
  return (
    <>
      <SelectTileGroup
        legend="연령대"
        name="ageGroup"
        options={AGE_GROUP_OPTIONS}
        value={ageGroup}
        onChange={onAgeGroupChange}
        columns={3}
        hint={ageGroup ? undefined : MISSING_HINT.ageGroup}
        disabled={disabled}
      />
      <SelectTileGroup
        legend="성별"
        name="gender"
        options={GENDER_OPTIONS}
        value={gender}
        onChange={onGenderChange}
        columns={2}
        hint={gender ? undefined : MISSING_HINT.gender}
        disabled={disabled}
      />
    </>
  );
}

/** 저장 실패 안내(Figma에 없음). 공통 Notice(error)로 서버 message와 요청 ID를 보인다. */
export function ProfileSaveErrorNotice({ error }: { error: ProfileRequestError }) {
  return (
    <Notice tone="error" requestId={error.requestId}>
      {error.message || DEFAULT_PROFILE_SAVE_ERROR}
    </Notice>
  );
}
