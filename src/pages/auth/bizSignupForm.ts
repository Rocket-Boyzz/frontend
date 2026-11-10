import { type ApiError, getApiErrorMessage } from '../../api/apiError';
import type {
  BizAccountValues,
  BizCompanyValues,
  BizSignupFieldName,
  BizSignupStep,
} from './BizSignupPage';
import type { FieldErrors } from './formValues';

/*
 * 기업 가입(SCR-015) 입력 규칙. 백엔드 POST /companies 검증과 같은 규칙을 화면에서 먼저 확인한다.
 * 서버가 최종 판단하므로 규칙이 바뀌면 서버 오류(mapSignupError)로도 같은 칸에 보인다.
 */
export const BIZ_REG_NO_DIGITS = 10;
export const LOGIN_ID_PATTERN = /^[a-z0-9_]{4,20}$/;
export const PASSWORD_MIN_LENGTH = 8;

/** 화면에서 먼저 막을 때의 문구(Figma에 없는 상태). 서버 오류는 서버 message를 그대로 쓴다. */
export const SIGNUP_VALIDATION_MESSAGES: Record<BizSignupFieldName, string> = {
  name: '회사명을 입력해 주세요.',
  bizRegNo: '사업자등록번호 숫자 10자리를 입력해 주세요.',
  loginId: '영문 소문자·숫자·밑줄 4~20자로 입력해 주세요.',
  password: '비밀번호를 8자 이상 입력해 주세요.',
  passwordConfirm: '비밀번호가 서로 달라요.',
};

const BIZ_REG_NO_SEPARATOR = /[-\s]/g;
const DIGITS_ONLY = /^\d+$/;

/** 하이픈·공백을 지운 사업자등록번호. 서버로는 이 값을 보낸다. */
export function normalizeBizRegNo(value: string): string {
  return value.replace(BIZ_REG_NO_SEPARATOR, '');
}

export function validateCompanyValues(
  values: BizCompanyValues,
): FieldErrors<keyof BizCompanyValues> {
  const errors: FieldErrors<keyof BizCompanyValues> = {};
  if (!values.name.trim()) errors.name = SIGNUP_VALIDATION_MESSAGES.name;

  const bizRegNo = normalizeBizRegNo(values.bizRegNo);
  if (bizRegNo.length !== BIZ_REG_NO_DIGITS || !DIGITS_ONLY.test(bizRegNo)) {
    errors.bizRegNo = SIGNUP_VALIDATION_MESSAGES.bizRegNo;
  }
  return errors;
}

export function validateAccountValues(
  values: BizAccountValues,
): FieldErrors<keyof BizAccountValues> {
  const errors: FieldErrors<keyof BizAccountValues> = {};
  if (!LOGIN_ID_PATTERN.test(values.loginId)) errors.loginId = SIGNUP_VALIDATION_MESSAGES.loginId;
  if (values.password.length < PASSWORD_MIN_LENGTH) {
    errors.password = SIGNUP_VALIDATION_MESSAGES.password;
  }
  if (values.password !== values.passwordConfirm) {
    errors.passwordConfirm = SIGNUP_VALIDATION_MESSAGES.passwordConfirm;
  }
  return errors;
}

export function hasFieldErrors(errors: FieldErrors<string>): boolean {
  return Object.keys(errors).length > 0;
}

/** 가입·번호 확인 API 오류 코드 → 오류를 보일 칸. 회사 정보 칸 오류는 1단계로 되돌려 보여 준다. */
const SIGNUP_ERROR_FIELD: Readonly<Record<string, BizSignupFieldName>> = {
  COMPANY_NAME_REQUIRED: 'name',
  INVALID_BIZ_REG_NO: 'bizRegNo',
  BIZ_REG_NO_TAKEN: 'bizRegNo',
  INVALID_LOGIN_ID: 'loginId',
  LOGIN_ID_TAKEN: 'loginId',
  PASSWORD_TOO_SHORT: 'password',
  PASSWORD_MISMATCH: 'passwordConfirm',
};

const COMPANY_STEP_FIELDS: ReadonlySet<BizSignupFieldName> = new Set(['name', 'bizRegNo']);

export interface BizNoCheckErrorOutcome {
  fieldErrors?: FieldErrors<BizSignupFieldName>;
  errorMessage?: string;
}

export interface SignupErrorOutcome {
  step: Exclude<BizSignupStep, 'complete'>;
  fieldErrors?: FieldErrors<BizSignupFieldName>;
  errorMessage?: string;
}

const SIGNUP_FIELD_NAMES: ReadonlySet<string> = new Set<BizSignupFieldName>([
  'name',
  'bizRegNo',
  'loginId',
  'password',
  'passwordConfirm',
]);

function isSignupFieldName(value: string): value is BizSignupFieldName {
  return SIGNUP_FIELD_NAMES.has(value);
}

/** 서버 details.fields 중 화면 칸과 이름이 같은 항목. 문구는 항목의 reason을 쓴다. */
function readDetailFieldErrors(error: ApiError): FieldErrors<BizSignupFieldName> {
  const errors: FieldErrors<BizSignupFieldName> = {};
  for (const { field, reason } of error.details?.fields ?? []) {
    if (isSignupFieldName(field) && !errors[field]) errors[field] = reason;
  }
  return errors;
}

function stepOf(fieldErrors: FieldErrors<BizSignupFieldName>): SignupErrorOutcome['step'] {
  const hasCompanyField = Object.keys(fieldErrors).some((field) =>
    COMPANY_STEP_FIELDS.has(field as BizSignupFieldName),
  );
  return hasCompanyField ? 'company' : 'account';
}

/**
 * 가입 실패를 어느 단계의 어느 칸에 보일지 정한다.
 * 1) 오류 코드로 칸을 정하고, 2) 코드로 못 정하면(INVALID_INPUT 등) details.fields의 field로 정한다.
 * 칸에 속하지 않는 오류는 2단계 폼 위 문구로 보인다.
 */
export function mapSignupError(error: ApiError): SignupErrorOutcome {
  const codeField = SIGNUP_ERROR_FIELD[error.code];
  const fieldErrors: FieldErrors<BizSignupFieldName> = codeField
    ? { [codeField]: getApiErrorMessage(error) }
    : readDetailFieldErrors(error);

  if (!hasFieldErrors(fieldErrors)) {
    return { step: 'account', errorMessage: getApiErrorMessage(error) };
  }
  return { step: stepOf(fieldErrors), fieldErrors };
}

/**
 * 번호 확인(1단계) 실패를 1단계 어느 칸에 보일지 정한다. 오류 코드 → 칸 대응은 가입 API와 같다.
 * 1단계 칸(회사명·번호)에 속하지 않는 오류(통신 오류 등)는 칸이 아니라 폼 위 문구로 보인다.
 */
export function mapBizNoCheckError(error: ApiError): BizNoCheckErrorOutcome {
  const outcome = mapSignupError(error);
  if (outcome.step === 'company') return { fieldErrors: outcome.fieldErrors };
  return { errorMessage: getApiErrorMessage(error) };
}
