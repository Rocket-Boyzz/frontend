import {
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
} from 'react';
import chevIcon from './icons/chev.svg';
import { cx, FOCUS_RING } from './classNames';

interface FieldBaseProps {
  /** 입력 항목 이름. 화면에 보이는 레이블이자 접근 가능한 이름이다. */
  label: string;
  /** 필수 표시(*)와 aria-required. 브라우저 기본 검증 말풍선은 띄우지 않는다. */
  required?: boolean;
  /** 레이블 옆 보조 설명(Figma hint). */
  hint?: ReactNode;
  /** 입력칸 아래 도움말. 오류가 있으면 오류 문구가 대신 보인다. 화면 너비별로 문구가 다르면 요소로 넘길 수 있다. */
  helperText?: ReactNode;
  /** 오류 문구. 값이 있으면 오류 상태가 되고, 입력칸과 aria-invalid·aria-describedby로 연결된다. */
  errorMessage?: string;
  /**
   * 문구 없이 오류 상태(빨간 테두리·aria-invalid)만 보인다. 오류 문구를 화면의 다른 곳에 한 번만 둘 때 쓴다.
   * 예: 로그인 실패에서 아이디 칸도 오류로 표시하고 문구는 비밀번호 칸 아래에만 둔다(aria-describedby로 그 문구를 연결).
   */
  isInvalid?: boolean;
  /**
   * 레이블 줄을 화면에서 숨기고 화면 읽기 프로그램에만 남긴다.
   * 레이블을 칸 위가 아닌 다른 모양(제목 + 버튼 줄 등)으로 화면이 직접 그릴 때 쓴다(SCR-019 상품 상세 설명).
   */
  isLabelHidden?: boolean;
  /**
   * 이 너비보다 좁은 화면에서만 레이블 줄을 숨기고 화면 읽기 프로그램에 남긴다.
   * 데스크톱은 칸 위에 레이블이 있고 모바일 Figma에는 없을 때 쓴다(SCR-023 상품·기간 선택).
   */
  labelHiddenBelow?: 'xl';
  /** 바깥 여백·너비 같은 배치용 클래스. 감싸는 요소에 붙는다. */
  className?: string;
}

type ControlOverrides = 'className' | 'required' | 'children';

export type TextFieldProps = FieldBaseProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, ControlOverrides> & {
    /**
     * 입력칸 안쪽 오른쪽에 고정으로 보이는 단위(예: g·ml). 입력값에는 들어가지 않는다.
     * 입력칸 설명(aria-describedby)으로도 읽힌다(SCR-019 전체 중량).
     */
    suffix?: string;
  };
export type SelectFieldProps = FieldBaseProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, ControlOverrides> & {
    /** <option> 목록. */
    children: ReactNode;
  };
export type TextareaFieldProps = FieldBaseProps &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, ControlOverrides>;

const CONTROL_CLASS = cx(
  'w-full rounded-sm bg-surface px-3 text-body text-fg placeholder:text-cap',
  'disabled:cursor-not-allowed disabled:opacity-50',
  // hover 규칙 2번(흰 바탕 → bg/sunken). 입력 중(포커스)에는 바탕을 바꾸지 않는다.
  'not-disabled:hover:not-focus:bg-sunk',
  FOCUS_RING,
);
// Figma Field Error: 테두리를 1.5px(border-emphasis) err로 바꾼다.
const BORDER_DEFAULT = 'border border-line-control';
const BORDER_ERROR = 'border-emphasis border-err';

interface FieldA11y {
  controlId: string;
  hintId: string | undefined;
  messageId: string | undefined;
  controlProps: {
    id: string;
    'aria-invalid': true | undefined;
    'aria-required': true | undefined;
    'aria-describedby': string | undefined;
  };
}

function hasError({ errorMessage, isInvalid }: Pick<FieldBaseProps, 'errorMessage' | 'isInvalid'>) {
  return Boolean(errorMessage) || Boolean(isInvalid);
}

function useFieldA11y(
  { hint, helperText, errorMessage, isInvalid, required }: FieldBaseProps,
  id: string | undefined,
  extraDescribedBy: string | undefined,
): FieldA11y {
  const generatedId = useId();
  const controlId = id ?? `${generatedId}-control`;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const message = errorMessage || helperText;
  const messageId = message ? `${controlId}-message` : undefined;
  const describedBy = [hintId, messageId, extraDescribedBy].filter(Boolean).join(' ');

  return {
    controlId,
    hintId,
    messageId,
    controlProps: {
      id: controlId,
      'aria-invalid': hasError({ errorMessage, isInvalid }) ? true : undefined,
      'aria-required': required ? true : undefined,
      'aria-describedby': describedBy || undefined,
    },
  };
}

interface FieldFrameProps extends FieldBaseProps {
  a11y: FieldA11y;
  children: ReactNode;
}

/** Figma Field(30:54): 레이블 줄(이름·필수·보조 설명) + 입력칸 + 도움말/오류 문구. */
function FieldFrame({
  label,
  required,
  hint,
  helperText,
  errorMessage,
  isLabelHidden,
  labelHiddenBelow,
  className,
  a11y,
  children,
}: FieldFrameProps) {
  const message = errorMessage || helperText;

  return (
    <div className={cx('flex w-full flex-col gap-1.5', className)}>
      <div
        className={
          isLabelHidden
            ? 'sr-only'
            : cx('flex flex-wrap items-center gap-1', labelHiddenBelow === 'xl' && 'max-xl:sr-only')
        }
      >
        <label htmlFor={a11y.controlId} className="text-body-sm-strong text-fg">
          {label}
          {required && (
            <span aria-hidden="true" className="ml-1 text-err">
              *
            </span>
          )}
        </label>
        {hint && (
          <span id={a11y.hintId} className="text-caption text-cap">
            {hint}
          </span>
        )}
      </div>
      {children}
      {message && (
        <p
          id={a11y.messageId}
          className={cx('text-caption', errorMessage ? 'text-err' : 'text-cap')}
        >
          {message}
        </p>
      )}
    </div>
  );
}

function pickBaseProps<T extends FieldBaseProps>(props: T) {
  const {
    label,
    required,
    hint,
    helperText,
    errorMessage,
    isInvalid,
    isLabelHidden,
    labelHiddenBelow,
    className,
    ...rest
  } = props;
  return {
    base: {
      label,
      required,
      hint,
      helperText,
      errorMessage,
      isInvalid,
      isLabelHidden,
      labelHiddenBelow,
      className,
    },
    rest,
  };
}

/** 한 줄 입력(Figma Type=Input). */
export function TextField(props: TextFieldProps) {
  const { base, rest } = pickBaseProps(props);
  const { id, 'aria-describedby': describedBy, type = 'text', suffix, ...inputProps } = rest;
  const suffixId = useId();
  const a11y = useFieldA11y(
    base,
    id,
    [describedBy, suffix ? suffixId : undefined].filter(Boolean).join(' ') || undefined,
  );
  const input = (
    <input
      type={type}
      {...inputProps}
      {...a11y.controlProps}
      className={cx(
        CONTROL_CLASS,
        'h-11',
        // 오른쪽 여백 = 안쪽 여백 12 + 단위 글자(g·ml까지) + 간격
        suffix && 'pr-14',
        hasError(base) ? BORDER_ERROR : BORDER_DEFAULT,
      )}
    />
  );

  return (
    <FieldFrame {...base} a11y={a11y}>
      {suffix ? (
        <div className="relative w-full">
          {input}
          <span
            id={suffixId}
            className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-body text-cap"
          >
            {suffix}
          </span>
        </div>
      ) : (
        input
      )}
    </FieldFrame>
  );
}

/** 목록 선택(Figma Type=Select). 브라우저 기본 select에 Figma 화살표 아이콘을 얹는다. */
export function SelectField(props: SelectFieldProps) {
  const { base, rest } = pickBaseProps(props);
  const { id, 'aria-describedby': describedBy, children, ...selectProps } = rest;
  const a11y = useFieldA11y(base, id, describedBy);

  return (
    <FieldFrame {...base} a11y={a11y}>
      <div className="relative w-full">
        <select
          {...selectProps}
          {...a11y.controlProps}
          // 오른쪽 여백 = 안쪽 여백 12 + 아이콘 18 + 간격 8 (Figma control)
          className={cx(
            CONTROL_CLASS,
            'h-11 appearance-none pr-9.5',
            // 아무것도 고르지 않은 값(value="")이면 Figma 자리표시 글자처럼 text/caption으로 보인다. 펼친 목록은 기본 글자색.
            "has-[option[value='']:checked]:text-cap [&>option]:text-fg",
            hasError(base) ? BORDER_ERROR : BORDER_DEFAULT,
          )}
        >
          {children}
        </select>
        <img
          src={chevIcon}
          alt=""
          width={18}
          height={18}
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
        />
      </div>
    </FieldFrame>
  );
}

/** 여러 줄 입력(Figma Type=Textarea, 높이 96). Figma에 크기 조절 손잡이가 없어 크기 조절을 막는다. */
export function TextareaField(props: TextareaFieldProps) {
  const { base, rest } = pickBaseProps(props);
  const { id, 'aria-describedby': describedBy, ...textareaProps } = rest;
  const a11y = useFieldA11y(base, id, describedBy);

  return (
    <FieldFrame {...base} a11y={a11y}>
      <textarea
        {...textareaProps}
        {...a11y.controlProps}
        className={cx(
          CONTROL_CLASS,
          'block h-24 resize-none py-2.5',
          hasError(base) ? BORDER_ERROR : BORDER_DEFAULT,
        )}
      />
    </FieldFrame>
  );
}
